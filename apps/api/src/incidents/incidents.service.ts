import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  DataSource,
  In,
  type EntityManager,
  type Geometry,
} from 'typeorm';
import {
  UserRole,
  UserStatus,
} from '../accounts/account.enums';
import { User } from '../accounts/entities/user.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { CurrentLocation } from '../location/entities/current-location.entity';
import { ResponderAssignment } from '../responders/entities/responder-assignment.entity';
import { ResponderProfile } from '../responders/entities/responder-profile.entity';
import {
  ResponderAssignmentState,
  ResponderAvailability,
} from '../responders/responder.enums';
import {
  IncidentLocationSource,
  IncidentPriority,
  IncidentPriorityEventType,
  IncidentPriorityTrigger,
  IncidentStatus,
  IncidentType,
} from './incident.enums';
import type {
  CreateSosInput,
  SosLocationInput,
  SubmitIncidentFeedbackInput,
} from './incident-input.schemas';
import {
  IncidentDeliveryPublisher,
} from './incident-delivery.publisher';
import {
  IncidentPriorityService,
} from './incident-priority.service';
import { IncidentFeedbackDismissal } from './entities/incident-feedback-dismissal.entity';
import { IncidentFeedback } from './entities/incident-feedback.entity';
import { Incident } from './entities/incident.entity';
import {
  IncidentPriorityEvent,
} from './entities/incident-priority-event.entity';
import { IncidentStatusEvent } from './entities/incident-status-event.entity';
import type {
  DismissIncidentFeedbackResultView,
  IncidentAcknowledgementResultView,
  IncidentFeedbackView,
  IncidentLifecycleAction,
  IncidentLocationView,
  IncidentPriorityEventView,
  IncidentPriorityOverrideResultView,
  IncidentStatusEventView,
  IncidentTransitionResultView,
  IncidentView,
  SocIncidentDetailView,
  SocIncidentView,
  SocResponderAssignmentHistoryView,
  SocResponderAvailabilityResultView,
  SocResponderOptionView,
  SosSubmissionView,
  SubmitIncidentFeedbackResultView,
  TouristResponderStatus,
} from './incident.types';

const MAX_CAPTURE_FUTURE_SKEW_MS =
  5 * 60 * 1000;

interface LocationSnapshot {
  geometry: Geometry;
  accuracyM: number;
  capturedAt: Date;
  source: IncidentLocationSource;
}

interface CreateSosTransactionResult {
  incident: Incident;
  created: boolean;
}

interface PointGeometry {
  type: 'Point';
  coordinates: [number, number];
}

interface IncidentTransitionOptions {
  expectedStatus: IncidentStatus;
  targetStatus: IncidentStatus;
  auditAction: string;
  note: string;
  auditMetadata?:
    Record<string, unknown>;
  idempotentWhen?: (
    incident: Incident,
  ) => boolean;
  prepare?: (
    manager: EntityManager,
    incident: Incident,
    transitionedAt: Date,
  ) => Promise<void> | void;
}

@Injectable()
export class IncidentsService {
  private readonly logger =
    new Logger(IncidentsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly deliveryPublisher:
      IncidentDeliveryPublisher,
    private readonly priorityService:
      IncidentPriorityService,
  ) {}

  async createSos(
    touristUserId: string,
    input: CreateSosInput,
  ): Promise<SosSubmissionView> {
    const receivedAt = new Date();

    if (
      input.location &&
      input.location.capturedAt.getTime() >
        receivedAt.getTime() +
          MAX_CAPTURE_FUTURE_SKEW_MS
    ) {
      throw new BadRequestException(
        'Location capturedAt is too far in the future.',
      );
    }

    const result =
      await this.dataSource.transaction(
        async (
          manager,
        ): Promise<CreateSosTransactionResult> => {
          const userRepository =
            manager.getRepository(User);

          const user =
            await userRepository.findOne({
              where: {
                id: touristUserId,
              },
              lock: {
                mode: 'pessimistic_write',
              },
            });

          if (!user) {
            throw new InternalServerErrorException(
              'Authenticated application user no longer exists.',
            );
          }

          const incidentRepository =
            manager.getRepository(Incident);

          const existing =
            await incidentRepository.findOneBy({
              touristUserId,
              clientRequestId:
                input.clientRequestId,
            });

          if (existing) {
            return {
              incident: existing,
              created: false,
            };
          }

          const location =
            await this.resolveLocationSnapshot(
              manager,
              touristUserId,
              input.location,
            );

          const incident =
            incidentRepository.create({
              touristUserId,
              clientRequestId:
                input.clientRequestId,
              incidentType:
                IncidentType.SOS,
              status:
                IncidentStatus.REPORTED,
              location:
                location?.geometry ?? null,
              locationAccuracyM:
                location?.accuracyM ?? null,
              locationCapturedAt:
                location?.capturedAt ?? null,
              locationSource:
                location?.source ?? null,
              acknowledgedAt: null,
              acknowledgedByUserId: null,
            });

          const saved =
            await incidentRepository.save(
              incident,
            );

          const statusEventRepository =
            manager.getRepository(
              IncidentStatusEvent,
            );

          await statusEventRepository.save(
            statusEventRepository.create({
              incidentId: saved.id,
              actorUserId: touristUserId,
              previousStatus: null,
              newStatus:
                IncidentStatus.REPORTED,
              note: null,
              createdAt: saved.createdAt,
            }),
          );

          return {
            incident: saved,
            created: true,
          };
        },
      );

    /*
     * The emergency already exists in PostgreSQL before
     * delivery is attempted. A delivery failure must never
     * roll back or erase the SOS.
     */
    if (result.created) {
      try {
        await this.deliveryPublisher
          .publishIncidentCreated({
            incidentId: result.incident.id,
            touristUserId,
            createdAt:
              result.incident.createdAt
                .toISOString(),
          });
      } catch {
        this.logger.warn(
          `Incident delivery publication failed after persistence for incident ${result.incident.id}.`,
        );
      }

      try {
        await this.priorityService
          .evaluateIncident(
            result.incident.id,
            IncidentPriorityTrigger
              .SOS_CREATED,
          );
      } catch {
        /*
         * The emergency is already authoritative in PostgreSQL.
         * Triage evaluation failure must never erase or reject it.
         */
        this.logger.warn(
          `Incident priority evaluation failed after SOS persistence for incident ${result.incident.id}.`,
        );
      }
    }

    return {
      created: result.created,
      incident:
        this.toIncidentView(
          result.incident,
        ),
    };
  }

  async listTouristIncidents(
    touristUserId: string,
  ): Promise<IncidentView[]> {
    const incidents =
      await this.dataSource
        .getRepository(Incident)
        .find({
          where: {
            touristUserId,
          },
          order: {
            createdAt: 'DESC',
          },
        });

    if (incidents.length === 0) {
      return [];
    }

    const assignments =
      await this.dataSource
        .getRepository(
          ResponderAssignment,
        )
        .find({
          where: {
            incidentId: In(
              incidents.map(
                (incident) =>
                  incident.id,
              ),
            ),
          },
          order: {
            assignedAt: 'DESC',
            createdAt: 'DESC',
            id: 'DESC',
          },
        });

    const feedbacks =
      await this.dataSource
        .getRepository(IncidentFeedback)
        .find({
          where: {
            incidentId: In(
              incidents.map(
                (incident) =>
                  incident.id,
              ),
            ),
          },
        });

    const feedbackIncidentIds =
      new Set(
        feedbacks.map(
          (feedback) =>
            feedback.incidentId,
        ),
      );

    const dismissals =
      await this.dataSource
        .getRepository(
          IncidentFeedbackDismissal,
        )
        .find({
          where: {
            incidentId: In(
              incidents.map(
                (incident) =>
                  incident.id,
              ),
            ),
          },
        });

    const dismissedFeedbackIncidentIds =
      new Set(
        dismissals.map(
          (dismissal) =>
            dismissal.incidentId,
        ),
      );

    const responderStatusByIncidentId =
      new Map<
        string,
        TouristResponderStatus
      >();

    for (const assignment of assignments) {
      if (
        responderStatusByIncidentId.has(
          assignment.incidentId,
        )
      ) {
        continue;
      }

      if (
        assignment.state ===
          ResponderAssignmentState
            .ASSIGNED ||
        assignment.state ===
          ResponderAssignmentState
            .RESPONDING ||
        assignment.state ===
          ResponderAssignmentState
            .COMPLETED
      ) {
        responderStatusByIncidentId.set(
          assignment.incidentId,
          assignment.state,
        );
      }
    }

    return incidents.map(
      (incident) =>
        this.toIncidentView(
          incident,
          responderStatusByIncidentId.get(
            incident.id,
          ) ?? null,
          feedbackIncidentIds.has(
            incident.id,
          ),
          dismissedFeedbackIncidentIds.has(
            incident.id,
          ),
        ),
    );
  }

  async submitIncidentFeedback(
    incidentId: string,
    touristUserId: string,
    input: SubmitIncidentFeedbackInput,
  ): Promise<SubmitIncidentFeedbackResultView> {
    return this.dataSource.transaction(
      'SERIALIZABLE',
      async (manager) => {
        const incident =
          await manager
            .getRepository(Incident)
            .createQueryBuilder('incident')
            .setLock('pessimistic_write')
            .where(
              'incident.id = :incidentId',
              { incidentId },
            )
            .getOne();

        if (
          !incident ||
          incident.touristUserId !==
            touristUserId
        ) {
          throw new NotFoundException(
            'Incident was not found.',
          );
        }

        if (
          incident.status !==
          IncidentStatus.CLOSED
        ) {
          throw new ConflictException(
            'Feedback can only be submitted after the incident is closed.',
          );
        }

        const feedbackRepository =
          manager.getRepository(
            IncidentFeedback,
          );

        const existingFeedback =
          await feedbackRepository
            .findOneBy({
              incidentId,
            });

        if (existingFeedback) {
          throw new ConflictException(
            'Feedback has already been submitted for this incident.',
          );
        }

        const existingDismissal =
          await manager
            .getRepository(
              IncidentFeedbackDismissal,
            )
            .findOneBy({
              incidentId,
            });

        if (existingDismissal) {
          throw new ConflictException(
            'Feedback was already dismissed for this incident.',
          );
        }

        const feedback =
          feedbackRepository.create({
            incidentId,
            touristUserId,
            rating: input.rating,
            comment:
              input.comment ?? null,
          });

        try {
          await feedbackRepository.save(
            feedback,
          );
        } catch (error) {
          if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === '23505'
          ) {
            throw new ConflictException(
              'Feedback has already been submitted for this incident.',
            );
          }

          throw error;
        }

        return {
          submitted: true,
        };
      },
    );
  }

  async dismissIncidentFeedback(
    incidentId: string,
    touristUserId: string,
  ): Promise<DismissIncidentFeedbackResultView> {
    return this.dataSource.transaction(
      'SERIALIZABLE',
      async (manager) => {
        const incident =
          await manager
            .getRepository(Incident)
            .createQueryBuilder('incident')
            .setLock('pessimistic_write')
            .where(
              'incident.id = :incidentId',
              { incidentId },
            )
            .getOne();

        if (
          !incident ||
          incident.touristUserId !==
            touristUserId
        ) {
          throw new NotFoundException(
            'Incident was not found.',
          );
        }

        if (
          incident.status !==
          IncidentStatus.CLOSED
        ) {
          throw new ConflictException(
            'Feedback can only be dismissed after the incident is closed.',
          );
        }

        const feedback =
          await manager
            .getRepository(
              IncidentFeedback,
            )
            .findOneBy({
              incidentId,
            });

        if (feedback) {
          throw new ConflictException(
            'Feedback has already been submitted for this incident.',
          );
        }

        const dismissalRepository =
          manager.getRepository(
            IncidentFeedbackDismissal,
          );

        const existingDismissal =
          await dismissalRepository
            .findOneBy({
              incidentId,
            });

        if (existingDismissal) {
          return {
            dismissed: true,
            changed: false,
          };
        }

        const dismissal =
          dismissalRepository.create({
            incidentId,
            touristUserId,
          });

        try {
          await dismissalRepository.save(
            dismissal,
          );
        } catch (error) {
          if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === '23505'
          ) {
            return {
              dismissed: true,
              changed: false,
            };
          }

          throw error;
        }

        return {
          dismissed: true,
          changed: true,
        };
      },
    );
  }

  async listSocIncidents():
    Promise<SocIncidentView[]> {
    const incidents =
      await this.dataSource
        .getRepository(Incident)
        .createQueryBuilder('incident')
        .orderBy(
          `CASE
            WHEN incident.status = :reported
              THEN 0
            ELSE 1
          END`,
          'ASC',
        )
        .addOrderBy(
          'incident.createdAt',
          'ASC',
        )
        .setParameter(
          'reported',
          IncidentStatus.REPORTED,
        )
        .getMany();

    if (incidents.length === 0) {
      return [];
    }

    const openAssignments =
      await this.dataSource
        .getRepository(
          ResponderAssignment,
        )
        .find({
          where: [
            {
              incidentId: In(
                incidents.map(
                  (incident) =>
                    incident.id,
                ),
              ),
              state:
                ResponderAssignmentState
                  .ASSIGNED,
            },
            {
              incidentId: In(
                incidents.map(
                  (incident) =>
                    incident.id,
                ),
              ),
              state:
                ResponderAssignmentState
                  .RESPONDING,
            },
          ],
        });

    const assignmentStateByIncidentId =
      new Map(
        openAssignments.map(
          (assignment) => [
            assignment.incidentId,
            assignment.state,
          ],
        ),
      );

    return incidents.map(
      (incident) =>
        this.toSocIncidentView(
          incident,
          assignmentStateByIncidentId.get(
            incident.id,
          ),
        ),
    );
  }

  async getSocIncident(
    incidentId: string,
  ): Promise<SocIncidentDetailView> {
    return this.dataSource.transaction(
      'REPEATABLE READ',
      async (manager) => {
        const incident =
          await manager
            .getRepository(Incident)
            .findOneBy({
              id: incidentId,
            });

        if (!incident) {
          throw new NotFoundException(
            'Incident was not found.',
          );
        }

        const statusEvents =
          await manager
            .getRepository(
              IncidentStatusEvent,
            )
            .find({
              where: {
                incidentId,
              },
              order: {
                createdAt: 'ASC',
                id: 'ASC',
              },
            });

        const priorityEvents =
          await manager
            .getRepository(
              IncidentPriorityEvent,
            )
            .find({
              where: {
                incidentId,
              },
              order: {
                createdAt: 'ASC',
                id: 'ASC',
              },
            });

        const assignments =
          await manager
            .getRepository(
              ResponderAssignment,
            )
            .find({
              where: {
                incidentId,
              },
              order: {
                assignedAt: 'ASC',
                createdAt: 'ASC',
                id: 'ASC',
              },
            });

        const feedback =
          await manager
            .getRepository(
              IncidentFeedback,
            )
            .findOneBy({
              incidentId,
            });

        const currentAssignment =
          assignments.find(
            (assignment) =>
              assignment.state ===
                ResponderAssignmentState
                  .ASSIGNED ||
              assignment.state ===
                ResponderAssignmentState
                  .RESPONDING,
          ) ?? null;

        return {
          ...this.toSocIncidentView(
            incident,
            currentAssignment?.state,
          ),
          feedback:
            feedback
              ? this.toIncidentFeedbackView(
                  feedback,
                )
              : null,
          timeline:
            statusEvents.map(
              (event) =>
                this.toIncidentStatusEventView(
                  event,
                ),
            ),
          priorityHistory:
            priorityEvents.map(
              (event) =>
                this.toIncidentPriorityEventView(
                  event,
                ),
            ),
          assignmentHistory:
            assignments.map(
              (assignment) =>
                this.toSocResponderAssignmentHistoryView(
                  assignment,
                ),
            ),
        };
      },
    );
  }

  async updatePriorityOverride(
    incidentId: string,
    actorUserId: string,
    priority: IncidentPriority | null,
    reason: string,
  ): Promise<IncidentPriorityOverrideResultView> {
    const result =
      await this.dataSource.transaction(
        async (manager) => {
          const incidentRepository =
            manager.getRepository(Incident);

          const incident =
            await incidentRepository.findOne({
              where: {
                id: incidentId,
              },
              lock: {
                mode: 'pessimistic_write',
              },
            });

          if (!incident) {
            throw new NotFoundException(
              'Incident was not found.',
            );
          }

          if (
            priority !== null &&
            incident.priorityOverridePriority ===
              priority &&
            incident.priorityOverrideReason ===
              reason &&
            incident.priorityOverrideByUserId ===
              actorUserId
          ) {
            return {
              changed: false,
              incident:
                this.toSocIncidentView(
                  incident,
                ),
            };
          }

          if (
            priority === null &&
            incident.priorityOverridePriority ===
              null
          ) {
            return {
              changed: false,
              incident:
                this.toSocIncidentView(
                  incident,
                ),
            };
          }

          const previousEffectivePriority =
            incident.effectivePriority;

          const previousOverridePriority =
            incident
              .priorityOverridePriority;

          const changedAt = new Date();

          const eventType =
            priority === null
              ? IncidentPriorityEventType
                  .OVERRIDE_CLEARED
              : IncidentPriorityEventType
                  .OVERRIDE_SET;

          const trigger =
            priority === null
              ? IncidentPriorityTrigger
                  .OVERRIDE_CLEARED
              : IncidentPriorityTrigger
                  .OPERATOR_OVERRIDE;

          if (priority === null) {
            incident
              .priorityOverridePriority =
              null;
            incident
              .priorityOverrideReason =
              null;
            incident
              .priorityOverrideByUserId =
              null;
            incident.priorityOverrideAt =
              null;
            incident.effectivePriority =
              incident.computedPriority;
          } else {
            incident
              .priorityOverridePriority =
              priority;
            incident
              .priorityOverrideReason =
              reason;
            incident
              .priorityOverrideByUserId =
              actorUserId;
            incident.priorityOverrideAt =
              changedAt;
            incident.effectivePriority =
              priority;
          }

          const saved =
            await incidentRepository.save(
              incident,
            );

          const priorityEventRepository =
            manager.getRepository(
              IncidentPriorityEvent,
            );

          await priorityEventRepository.save(
            priorityEventRepository.create({
              incidentId: saved.id,
              eventType,
              trigger,
              actorUserId,
              computedPriority:
                saved.computedPriority,
              effectivePriority:
                saved.effectivePriority,
              reasons:
                saved.priorityReasons,
              signals:
                saved.prioritySignals,
              rulesetVersion:
                saved
                  .priorityRulesetVersion,
              overridePriority:
                saved
                  .priorityOverridePriority,
              actionReason: reason,
              createdAt: changedAt,
            }),
          );

          const auditRepository =
            manager.getRepository(AuditLog);

          await auditRepository.save(
            auditRepository.create({
              actorUserId,
              action:
                priority === null
                  ? 'INCIDENT_PRIORITY_OVERRIDE_CLEARED'
                  : 'INCIDENT_PRIORITY_OVERRIDE_SET',
              resourceType:
                'INCIDENT',
              resourceId:
                saved.id,
              metadata: {
                computedPriority:
                  saved.computedPriority,
                previousEffectivePriority,
                effectivePriority:
                  saved.effectivePriority,
                previousOverridePriority,
                overridePriority:
                  saved
                    .priorityOverridePriority,
                reason,
              },
            }),
          );

          return {
            changed: true,
            incident:
              this.toSocIncidentView(
                saved,
              ),
          };
        },
      );

    if (result.changed) {
      try {
        await this.deliveryPublisher
          .publishIncidentPriorityChanged({
            incidentId:
              result.incident.id,
            touristUserId:
              result.incident
                .touristUserId,
            assignedResponderUserId:
              result.incident.assignment
                ?.responderUserId ??
              null,
            updatedAt:
              result.incident.updatedAt,
          });
      } catch {
        this.logger.warn(
          `Incident priority delivery publication failed after override persistence for incident ${result.incident.id}.`,
        );
      }
    }

    return result;
  }

  async listSocResponders():
    Promise<SocResponderOptionView[]> {
    const responders =
      await this.dataSource
        .getRepository(User)
        .find({
          where: {
            role: UserRole.RESPONDER,
            status: UserStatus.ACTIVE,
          },
          order: {
            createdAt: 'ASC',
            id: 'ASC',
          },
        });

    if (responders.length === 0) {
      return [];
    }

    const responderUserIds =
      responders.map(
        (responder) => responder.id,
      );

    const profiles =
      await this.dataSource
        .getRepository(ResponderProfile)
        .find({
          where: {
            userId: In(responderUserIds),
          },
        });

    const openAssignments =
      await this.dataSource
        .getRepository(
          ResponderAssignment,
        )
        .find({
          where: [
            {
              responderUserId:
                In(responderUserIds),
              state:
                ResponderAssignmentState
                  .ASSIGNED,
            },
            {
              responderUserId:
                In(responderUserIds),
              state:
                ResponderAssignmentState
                  .RESPONDING,
            },
          ],
        });

    const profileByUserId =
      new Map(
        profiles.map(
          (profile) => [
            profile.userId,
            profile,
          ],
        ),
      );

    const assignmentStatesByUserId =
      new Map<
        string,
        Set<ResponderAssignmentState>
      >();

    for (
      const assignment
      of openAssignments
    ) {
      const states =
        assignmentStatesByUserId.get(
          assignment.responderUserId,
        ) ??
        new Set<ResponderAssignmentState>();

      states.add(assignment.state);

      assignmentStatesByUserId.set(
        assignment.responderUserId,
        states,
      );
    }

    return responders
      .map(
        (
          responder,
        ): SocResponderOptionView | null => {
        const profile =
          profileByUserId.get(
            responder.id,
          );

        if (!profile) {
          return null;
        }

        const assignmentStates =
          assignmentStatesByUserId.get(
            responder.id,
          );

        const operationalState =
          assignmentStates?.has(
            ResponderAssignmentState
              .RESPONDING,
          )
            ? 'RESPONDING'
            : assignmentStates?.has(
                  ResponderAssignmentState
                    .ASSIGNED,
                )
              ? 'ASSIGNED'
              : profile.availability;

        return {
          userId: responder.id,
          displayName:
            profile.displayName,
          teamLabel:
            profile.teamLabel,
          availability:
            profile.availability,
          operationalState,
          assignable:
            profile.availability ===
              ResponderAvailability
                .AVAILABLE,
        };
      },
      )
      .filter(
        (
          responder,
        ): responder is
          SocResponderOptionView =>
          responder !== null,
      );
  }

  async updateResponderAvailability(
    responderUserId: string,
    actorUserId: string,
    availability: ResponderAvailability,
    note: string,
  ): Promise<SocResponderAvailabilityResultView> {
    return this.dataSource.transaction(
      async (manager) => {
        const responder =
          await manager
            .getRepository(User)
            .findOne({
              where: {
                id: responderUserId,
              },
              lock: {
                mode: 'pessimistic_read',
              },
            });

        if (
          !responder ||
          responder.role !==
            UserRole.RESPONDER ||
          responder.status !==
            UserStatus.ACTIVE
        ) {
          throw new BadRequestException(
            'Responder must be an active responder account.',
          );
        }

        const profileRepository =
          manager.getRepository(
            ResponderProfile,
          );

        const profile =
          await profileRepository.findOne({
            where: {
              userId: responderUserId,
            },
            lock: {
              mode: 'pessimistic_write',
            },
          });

        if (!profile) {
          throw new InternalServerErrorException(
            'Responder profile was not found.',
          );
        }

        if (
          profile.availability ===
          availability
        ) {
          return {
            changed: false,
            userId: responderUserId,
            availability:
              profile.availability,
          };
        }

        const previousAvailability =
          profile.availability;

        profile.availability =
          availability;

        await profileRepository.save(
          profile,
        );

        const auditRepository =
          manager.getRepository(AuditLog);

        await auditRepository.save(
          auditRepository.create({
            actorUserId,
            action:
              'RESPONDER_AVAILABILITY_UPDATED',
            resourceType:
              'RESPONDER_PROFILE',
            resourceId:
              responderUserId,
            metadata: {
              fromAvailability:
                previousAvailability,
              toAvailability:
                availability,
              note,
            },
          }),
        );

        return {
          changed: true,
          userId: responderUserId,
          availability,
        };
      },
    );
  }

  async acknowledgeIncident(
    incidentId: string,
    actorUserId: string,
  ): Promise<IncidentAcknowledgementResultView> {
    const result =
      await this.dataSource.transaction(
      async (manager) => {
        const incidentRepository =
          manager.getRepository(Incident);

        const incident =
          await incidentRepository.findOne({
            where: {
              id: incidentId,
            },
            lock: {
              mode: 'pessimistic_write',
            },
          });

        if (!incident) {
          throw new NotFoundException(
            'Incident was not found.',
          );
        }

        if (
          incident.status ===
          IncidentStatus.ACKNOWLEDGED
        ) {
          return {
            changed: false,
            incident:
              this.toSocIncidentView(
                incident,
              ),
          };
        }

        if (
          incident.status !==
          IncidentStatus.REPORTED
        ) {
          throw new ConflictException(
            'Incident cannot be acknowledged from its current lifecycle state.',
          );
        }

        const previousStatus =
          incident.status;

        const acknowledgedAt =
          new Date();

        incident.status =
          IncidentStatus.ACKNOWLEDGED;

        incident.acknowledgedAt =
          acknowledgedAt;

        incident.acknowledgedByUserId =
          actorUserId;

        const saved =
          await incidentRepository.save(
            incident,
          );

        const statusEventRepository =
          manager.getRepository(
            IncidentStatusEvent,
          );

        await statusEventRepository.save(
          statusEventRepository.create({
            incidentId: saved.id,
            actorUserId,
            previousStatus,
            newStatus:
              IncidentStatus.ACKNOWLEDGED,
            note: null,
            createdAt: acknowledgedAt,
          }),
        );

        const auditRepository =
          manager.getRepository(AuditLog);

        await auditRepository.save(
          auditRepository.create({
            actorUserId,
            action:
              'INCIDENT_ACKNOWLEDGED',
            resourceType:
              'INCIDENT',
            resourceId:
              saved.id,
            metadata: {
              incidentType:
                saved.incidentType,
              fromStatus:
                previousStatus,
              toStatus:
                IncidentStatus
                  .ACKNOWLEDGED,
            },
          }),
        );

        return {
          changed: true,
          incident:
            this.toSocIncidentView(
              saved,
            ),
        };
      },
    );

    await this.publishIncidentLifecycleChanged(
      result,
    );

    return result;
  }

  async triageIncident(
    incidentId: string,
    actorUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
    return this.transitionSocIncident(
      incidentId,
      actorUserId,
      {
        expectedStatus:
          IncidentStatus.ACKNOWLEDGED,
        targetStatus:
          IncidentStatus.TRIAGED,
        auditAction:
          'INCIDENT_TRIAGED',
        note,
      },
    );
  }

  async assignIncident(
    incidentId: string,
    actorUserId: string,
    responderUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
    return this.transitionSocIncident(
      incidentId,
      actorUserId,
      {
        expectedStatus:
          IncidentStatus.TRIAGED,
        targetStatus:
          IncidentStatus.ASSIGNED,
        auditAction:
          'INCIDENT_ASSIGNED',
        note,
        auditMetadata: {
          responderUserId,
        },
        idempotentWhen:
          (incident) =>
            incident
              .assignedResponderUserId ===
            responderUserId,
        prepare: async (
          manager,
          incident,
          transitionedAt,
        ) => {
          const responder =
            await manager
              .getRepository(User)
              .findOne({
                where: {
                  id: responderUserId,
                },
                lock: {
                  mode: 'pessimistic_read',
                },
              });

          if (
            !responder ||
            responder.role !==
              UserRole.RESPONDER ||
            responder.status !==
              UserStatus.ACTIVE
          ) {
            throw new BadRequestException(
              'Assigned user must be an active responder.',
            );
          }

          const responderProfile =
            await manager
              .getRepository(
                ResponderProfile,
              )
              .findOne({
                where: {
                  userId:
                    responderUserId,
                },
                lock: {
                  mode:
                    'pessimistic_write',
                },
              });

          if (
            !responderProfile ||
            responderProfile
              .availability !==
              ResponderAvailability
                .AVAILABLE
          ) {
            throw new BadRequestException(
              'Assigned responder must be available.',
            );
          }

          const assignmentRepository =
            manager.getRepository(
              ResponderAssignment,
            );

          await assignmentRepository.save(
            assignmentRepository.create({
              incidentId:
                incident.id,
              responderUserId:
                responder.id,
              assignedByUserId:
                actorUserId,
              state:
                ResponderAssignmentState
                  .ASSIGNED,
              assignmentNote:
                note,
              assignedAt:
                transitionedAt,
              respondingAt:
                null,
              respondingByUserId:
                null,
              respondingNote:
                null,
              completedAt:
                null,
              completedByUserId:
                null,
              completionNote:
                null,
              reassignedAt:
                null,
              reassignedByUserId:
                null,
              reassignmentNote:
                null,
              createdAt:
                transitionedAt,
            }),
          );

          incident
            .assignedResponderUserId =
            responder.id;

          incident.assignedAt =
            transitionedAt;
        },
      },
    );
  }

  async reassignIncident(
    incidentId: string,
    actorUserId: string,
    expectedResponderUserId: string,
    responderUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
    if (
      expectedResponderUserId ===
      responderUserId
    ) {
      throw new BadRequestException(
        'Replacement responder must differ from the current responder.',
      );
    }

    const result =
      await this.dataSource.transaction(
        async (manager) => {
          const incidentRepository =
            manager.getRepository(Incident);

          const incident =
            await incidentRepository.findOne({
              where: {
                id: incidentId,
              },
              lock: {
                mode:
                  'pessimistic_write',
              },
            });

          if (!incident) {
            throw new NotFoundException(
              'Incident was not found.',
            );
          }

          if (
            incident.status !==
              IncidentStatus.ASSIGNED &&
            incident.status !==
              IncidentStatus.RESPONDING
          ) {
            throw new ConflictException(
              'Incident cannot be reassigned from its current lifecycle state.',
            );
          }

          const assignmentRepository =
            manager.getRepository(
              ResponderAssignment,
            );

          const currentAssignment =
            await assignmentRepository
              .findOne({
                where: [
                  {
                    incidentId:
                      incident.id,
                    state:
                      ResponderAssignmentState
                        .ASSIGNED,
                  },
                  {
                    incidentId:
                      incident.id,
                    state:
                      ResponderAssignmentState
                        .RESPONDING,
                  },
                ],
                lock: {
                  mode:
                    'pessimistic_write',
                },
              });

          if (!currentAssignment) {
            throw new InternalServerErrorException(
              'Current responder assignment was not found.',
            );
          }

          if (
            incident
              .assignedResponderUserId !==
            currentAssignment
              .responderUserId
          ) {
            throw new InternalServerErrorException(
              'Incident responder assignment is inconsistent.',
            );
          }

          if (
            currentAssignment
              .responderUserId !==
            expectedResponderUserId
          ) {
            const exactRetry =
              incident
                .assignedResponderUserId ===
                responderUserId &&
              currentAssignment
                .responderUserId ===
                responderUserId &&
              currentAssignment
                .assignedByUserId ===
                actorUserId &&
              currentAssignment
                .assignmentNote ===
                note &&
              await assignmentRepository
                .findOne({
                  where: {
                    incidentId:
                      incident.id,
                    responderUserId:
                      expectedResponderUserId,
                    state:
                      ResponderAssignmentState
                        .REASSIGNED,
                    reassignedByUserId:
                      actorUserId,
                    reassignmentNote:
                      note,
                  },
                  order: {
                    reassignedAt:
                      'DESC',
                    createdAt:
                      'DESC',
                    id: 'DESC',
                  },
                }) !== null;

            if (exactRetry) {
              return {
                changed: false,
                incident:
                  this.toSocIncidentView(
                    incident,
                    ResponderAssignmentState
                      .ASSIGNED,
                  ),
                previousAssignedResponderUserId:
                  expectedResponderUserId,
              };
            }

            throw new ConflictException(
              'Incident assignment changed since it was loaded.',
            );
          }

          const responder =
            await manager
              .getRepository(User)
              .findOne({
                where: {
                  id: responderUserId,
                },
                lock: {
                  mode:
                    'pessimistic_read',
                },
              });

          if (
            !responder ||
            responder.role !==
              UserRole.RESPONDER ||
            responder.status !==
              UserStatus.ACTIVE
          ) {
            throw new BadRequestException(
              'Assigned user must be an active responder.',
            );
          }

          const responderProfile =
            await manager
              .getRepository(
                ResponderProfile,
              )
              .findOne({
                where: {
                  userId:
                    responderUserId,
                },
                lock: {
                  mode:
                    'pessimistic_write',
                },
              });

          if (
            !responderProfile ||
            responderProfile
              .availability !==
              ResponderAvailability
                .AVAILABLE
          ) {
            throw new BadRequestException(
              'Assigned responder must be available.',
            );
          }

          const reassignedAt =
            new Date();

          const previousResponderUserId =
            currentAssignment
              .responderUserId;

          currentAssignment.state =
            ResponderAssignmentState
              .REASSIGNED;
          currentAssignment.reassignedAt =
            reassignedAt;
          currentAssignment
            .reassignedByUserId =
            actorUserId;
          currentAssignment
            .reassignmentNote =
            note;

          await assignmentRepository.save(
            currentAssignment,
          );

          await assignmentRepository.save(
            assignmentRepository.create({
              incidentId:
                incident.id,
              responderUserId:
                responder.id,
              assignedByUserId:
                actorUserId,
              state:
                ResponderAssignmentState
                  .ASSIGNED,
              assignmentNote:
                note,
              assignedAt:
                reassignedAt,
              respondingAt:
                null,
              respondingByUserId:
                null,
              respondingNote:
                null,
              completedAt:
                null,
              completedByUserId:
                null,
              completionNote:
                null,
              reassignedAt:
                null,
              reassignedByUserId:
                null,
              reassignmentNote:
                null,
              createdAt:
                reassignedAt,
            }),
          );

          incident
            .assignedResponderUserId =
            responder.id;
          incident.assignedAt =
            reassignedAt;

          const saved =
            await incidentRepository.save(
              incident,
            );

          const auditRepository =
            manager.getRepository(AuditLog);

          await auditRepository.save(
            auditRepository.create({
              actorUserId,
              action:
                'INCIDENT_RESPONDER_REASSIGNED',
              resourceType:
                'INCIDENT',
              resourceId:
                saved.id,
              metadata: {
                incidentStatus:
                  saved.status,
                previousResponderUserId,
                responderUserId:
                  responder.id,
                note,
              },
            }),
          );

          return {
            changed: true,
            incident:
              this.toSocIncidentView(
                saved,
                ResponderAssignmentState
                  .ASSIGNED,
              ),
            previousAssignedResponderUserId:
              previousResponderUserId,
          };
        },
      );

    if (result.changed) {
      try {
        await this.deliveryPublisher
          .publishIncidentAssignmentChanged({
            incidentId:
              result.incident.id,
            touristUserId:
              result.incident
                .touristUserId,
            previousAssignedResponderUserId:
              result
                .previousAssignedResponderUserId,
            assignedResponderUserId:
              result.incident.assignment
                ?.responderUserId ??
              null,
            updatedAt:
              result.incident.updatedAt,
          });
      } catch {
        this.logger.warn(
          `Incident assignment delivery publication failed after reassignment persistence for incident ${result.incident.id}.`,
        );
      }
    }

    return {
      changed: result.changed,
      incident: result.incident,
    };
  }

  async startIncidentResponse(
    incidentId: string,
    actorUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
    const incident =
      await this.dataSource
        .getRepository(Incident)
        .findOneBy({
          id: incidentId,
        });

    if (!incident) {
      throw new NotFoundException(
        'Incident was not found.',
      );
    }

    if (
      incident.status ===
      IncidentStatus.ASSIGNED
    ) {
      return this.transitionSocIncident(
        incidentId,
        actorUserId,
        {
          expectedStatus:
            IncidentStatus.ASSIGNED,
          targetStatus:
            IncidentStatus.RESPONDING,
          auditAction:
            'INCIDENT_RESPONDING',
          note,
          prepare: async (
            manager,
            lockedIncident,
            transitionedAt,
          ) => {
            const assignment =
              await manager
                .getRepository(
                  ResponderAssignment,
                )
                .findOne({
                  where: {
                    incidentId:
                      lockedIncident.id,
                    state:
                      ResponderAssignmentState
                        .ASSIGNED,
                  },
                  lock: {
                    mode:
                      'pessimistic_write',
                  },
                });

            if (!assignment) {
              throw new InternalServerErrorException(
                'Current responder assignment was not found.',
              );
            }

            assignment.state =
              ResponderAssignmentState
                .RESPONDING;
            assignment.respondingAt =
              transitionedAt;
            assignment
              .respondingByUserId =
              actorUserId;
            assignment.respondingNote =
              note;

            await manager
              .getRepository(
                ResponderAssignment,
              )
              .save(assignment);
          },
        },
      );
    }

    if (
      incident.status !==
      IncidentStatus.RESPONDING
    ) {
      throw new ConflictException(
        'Incident response cannot be started from its current lifecycle state.',
      );
    }

    const result =
      await this.dataSource.transaction(
        async (manager) => {
          const incidentRepository =
            manager.getRepository(Incident);

          const lockedIncident =
            await incidentRepository.findOne({
              where: {
                id: incidentId,
              },
              lock: {
                mode:
                  'pessimistic_write',
              },
            });

          if (!lockedIncident) {
            throw new NotFoundException(
              'Incident was not found.',
            );
          }

          if (
            lockedIncident.status !==
            IncidentStatus.RESPONDING
          ) {
            throw new ConflictException(
              'Incident response cannot be started from its current lifecycle state.',
            );
          }

          const assignmentRepository =
            manager.getRepository(
              ResponderAssignment,
            );

          const assignment =
            await assignmentRepository
              .findOne({
                where: [
                  {
                    incidentId:
                      lockedIncident.id,
                    state:
                      ResponderAssignmentState
                        .ASSIGNED,
                  },
                  {
                    incidentId:
                      lockedIncident.id,
                    state:
                      ResponderAssignmentState
                        .RESPONDING,
                  },
                ],
                lock: {
                  mode:
                    'pessimistic_write',
                },
              });

          if (!assignment) {
            throw new InternalServerErrorException(
              'Current responder assignment was not found.',
            );
          }

          if (
            lockedIncident
              .assignedResponderUserId !==
            assignment.responderUserId
          ) {
            throw new InternalServerErrorException(
              'Incident responder assignment is inconsistent.',
            );
          }

          if (
            assignment.state ===
            ResponderAssignmentState
              .RESPONDING
          ) {
            if (
              assignment
                .respondingByUserId ===
                actorUserId &&
              assignment
                .respondingNote ===
                note
            ) {
              return {
                changed: false,
                incident:
                  this.toSocIncidentView(
                    lockedIncident,
                    ResponderAssignmentState
                      .RESPONDING,
                  ),
              };
            }

            throw new ConflictException(
              'Current responder assignment already started responding with different operational data.',
            );
          }

          const respondingAt =
            new Date();

          assignment.state =
            ResponderAssignmentState
              .RESPONDING;
          assignment.respondingAt =
            respondingAt;
          assignment
            .respondingByUserId =
            actorUserId;
          assignment.respondingNote =
            note;

          await assignmentRepository.save(
            assignment,
          );

          lockedIncident.updatedAt =
            respondingAt;

          const saved =
            await incidentRepository.save(
              lockedIncident,
            );

          const auditRepository =
            manager.getRepository(AuditLog);

          await auditRepository.save(
            auditRepository.create({
              actorUserId,
              action:
                'RESPONDER_ASSIGNMENT_RESPONDING',
              resourceType:
                'RESPONDER_ASSIGNMENT',
              resourceId:
                assignment.id,
              metadata: {
                incidentId:
                  saved.id,
                responderUserId:
                  assignment
                    .responderUserId,
                incidentStatus:
                  saved.status,
                note,
              },
            }),
          );

          return {
            changed: true,
            incident:
              this.toSocIncidentView(
                saved,
                ResponderAssignmentState
                  .RESPONDING,
              ),
          };
        },
      );

    if (result.changed) {
      try {
        await this.deliveryPublisher
          .publishIncidentAssignmentChanged({
            incidentId:
              result.incident.id,
            touristUserId:
              result.incident
                .touristUserId,
            previousAssignedResponderUserId:
              null,
            assignedResponderUserId:
              result.incident.assignment
                ?.responderUserId ??
              null,
            updatedAt:
              result.incident.updatedAt,
          });
      } catch {
        this.logger.warn(
          `Incident assignment delivery publication failed after response-state persistence for incident ${result.incident.id}.`,
        );
      }
    }

    return result;
  }

  async resolveIncident(
    incidentId: string,
    actorUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
    return this.transitionSocIncident(
      incidentId,
      actorUserId,
      {
        expectedStatus:
          IncidentStatus.RESPONDING,
        targetStatus:
          IncidentStatus.RESOLVED,
        auditAction:
          'INCIDENT_RESOLVED',
        note,
        prepare: async (
          manager,
          incident,
          transitionedAt,
        ) => {
          const assignment =
            await manager
              .getRepository(
                ResponderAssignment,
              )
              .findOne({
                where: [
                  {
                    incidentId:
                      incident.id,
                    state:
                      ResponderAssignmentState
                        .ASSIGNED,
                  },
                  {
                    incidentId:
                      incident.id,
                    state:
                      ResponderAssignmentState
                        .RESPONDING,
                  },
                ],
                lock: {
                  mode:
                    'pessimistic_write',
                },
              });

          if (!assignment) {
            throw new InternalServerErrorException(
              'Current responder assignment was not found.',
            );
          }

          if (
            incident
              .assignedResponderUserId !==
            assignment.responderUserId
          ) {
            throw new InternalServerErrorException(
              'Incident responder assignment is inconsistent.',
            );
          }

          if (
            assignment.state ===
            ResponderAssignmentState
              .ASSIGNED
          ) {
            throw new ConflictException(
              'Current responder must start responding before incident resolution.',
            );
          }

          assignment.state =
            ResponderAssignmentState
              .COMPLETED;
          assignment.completedAt =
            transitionedAt;
          assignment.completedByUserId =
            actorUserId;
          assignment.completionNote =
            note;

          await manager
            .getRepository(
              ResponderAssignment,
            )
            .save(assignment);

          incident.resolvedAt =
            transitionedAt;
        },
      },
    );
  }

  async closeIncident(
    incidentId: string,
    actorUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
    return this.transitionSocIncident(
      incidentId,
      actorUserId,
      {
        expectedStatus:
          IncidentStatus.RESOLVED,
        targetStatus:
          IncidentStatus.CLOSED,
        auditAction:
          'INCIDENT_CLOSED',
        note,
        prepare: (
          _manager,
          incident,
          transitionedAt,
        ) => {
          incident.closedAt =
            transitionedAt;
        },
      },
    );
  }

  private async publishIncidentLifecycleChanged(
    result: IncidentTransitionResultView,
  ): Promise<void> {
    if (!result.changed) {
      return;
    }

    try {
      await this.deliveryPublisher
        .publishIncidentLifecycleChanged({
          incidentId:
            result.incident.id,
          touristUserId:
            result.incident
              .touristUserId,
          assignedResponderUserId:
            result.incident.assignment
              ?.responderUserId ?? null,
          updatedAt:
            result.incident.updatedAt,
        });
    } catch {
      this.logger.warn(
        `Incident lifecycle delivery publication failed after persistence for incident ${result.incident.id}.`,
      );
    }
  }

  private async transitionSocIncident(
    incidentId: string,
    actorUserId: string,
    options: IncidentTransitionOptions,
  ): Promise<IncidentTransitionResultView> {
    const result =
      await this.dataSource.transaction(
      async (manager) => {
        const incidentRepository =
          manager.getRepository(Incident);

        const incident =
          await incidentRepository.findOne({
            where: {
              id: incidentId,
            },
            lock: {
              mode: 'pessimistic_write',
            },
          });

        if (!incident) {
          throw new NotFoundException(
            'Incident was not found.',
          );
        }

        if (
          incident.status ===
          options.targetStatus
        ) {
          const completedEvent =
            await manager
              .getRepository(
                IncidentStatusEvent,
              )
              .findOne({
                where: {
                  incidentId:
                    incident.id,
                  previousStatus:
                    options.expectedStatus,
                  newStatus:
                    options.targetStatus,
                },
                order: {
                  createdAt: 'DESC',
                  id: 'DESC',
                },
              });

          const sameOperationalRequest =
            completedEvent?.actorUserId ===
              actorUserId &&
            completedEvent.note ===
              options.note &&
            (
              !options.idempotentWhen ||
              options.idempotentWhen(
                incident,
              )
            );

          if (!sameOperationalRequest) {
            throw new ConflictException(
              'Incident already completed this lifecycle action with different operational data.',
            );
          }

          return {
            changed: false,
            incident:
              this.toSocIncidentView(
                incident,
              ),
          };
        }

        if (
          incident.status !==
          options.expectedStatus
        ) {
          throw new ConflictException(
            'Incident lifecycle transition is not allowed from the current status.',
          );
        }

        const previousStatus =
          incident.status;

        const transitionedAt =
          new Date();

        if (options.prepare) {
          await options.prepare(
            manager,
            incident,
            transitionedAt,
          );
        }

        incident.status =
          options.targetStatus;

        const saved =
          await incidentRepository.save(
            incident,
          );

        const statusEventRepository =
          manager.getRepository(
            IncidentStatusEvent,
          );

        await statusEventRepository.save(
          statusEventRepository.create({
            incidentId: saved.id,
            actorUserId,
            previousStatus,
            newStatus:
              options.targetStatus,
            note: options.note,
            createdAt:
              transitionedAt,
          }),
        );

        const auditRepository =
          manager.getRepository(AuditLog);

        await auditRepository.save(
          auditRepository.create({
            actorUserId,
            action:
              options.auditAction,
            resourceType:
              'INCIDENT',
            resourceId:
              saved.id,
            metadata: {
              incidentType:
                saved.incidentType,
              fromStatus:
                previousStatus,
              toStatus:
                options.targetStatus,
              ...options.auditMetadata,
            },
          }),
        );

        return {
          changed: true,
          incident:
            this.toSocIncidentView(
              saved,
            ),
        };
      },
    );

    await this.publishIncidentLifecycleChanged(
      result,
    );

    return result;
  }

  private async resolveLocationSnapshot(
    manager: EntityManager,
    touristUserId: string,
    submittedLocation:
      | SosLocationInput
      | undefined,
  ): Promise<LocationSnapshot | null> {
    if (submittedLocation) {
      return {
        geometry:
          this.createPointGeometry(
            submittedLocation.longitude,
            submittedLocation.latitude,
          ),
        accuracyM:
          submittedLocation.accuracyM,
        capturedAt:
          submittedLocation.capturedAt,
        source:
          IncidentLocationSource
            .SOS_SUBMISSION,
      };
    }

    const currentLocation =
      await manager
        .getRepository(CurrentLocation)
        .findOneBy({
          touristUserId,
        });

    if (!currentLocation) {
      return null;
    }

    return {
      geometry:
        currentLocation.geometry,
      accuracyM:
        currentLocation.accuracyM,
      capturedAt:
        currentLocation.capturedAt,
      source:
        IncidentLocationSource
          .CURRENT_LOCATION,
    };
  }

  private createPointGeometry(
    longitude: number,
    latitude: number,
  ): Geometry {
    return {
      type: 'Point',
      coordinates: [
        longitude,
        latitude,
      ],
    } as Geometry;
  }

  private toSocResponderAssignmentHistoryView(
    assignment: ResponderAssignment,
  ): SocResponderAssignmentHistoryView {
    return {
      id: assignment.id,
      responderUserId:
        assignment.responderUserId,
      assignedByUserId:
        assignment.assignedByUserId,
      state: assignment.state,
      assignmentNote:
        assignment.assignmentNote,
      assignedAt:
        assignment.assignedAt.toISOString(),
      respondingAt:
        assignment.respondingAt
          ?.toISOString() ?? null,
      respondingByUserId:
        assignment.respondingByUserId,
      respondingNote:
        assignment.respondingNote,
      completedAt:
        assignment.completedAt
          ?.toISOString() ?? null,
      completedByUserId:
        assignment.completedByUserId,
      completionNote:
        assignment.completionNote,
      reassignedAt:
        assignment.reassignedAt
          ?.toISOString() ?? null,
      reassignedByUserId:
        assignment.reassignedByUserId,
      reassignmentNote:
        assignment.reassignmentNote,
    };
  }

  private toIncidentFeedbackView(
    feedback: IncidentFeedback,
  ): IncidentFeedbackView {
    return {
      rating: feedback.rating,
      comment: feedback.comment,
      createdAt:
        feedback.createdAt.toISOString(),
    };
  }

  private toSocIncidentView(
    incident: Incident,
    currentAssignmentState?:
      ResponderAssignmentState,
  ): SocIncidentView {
    const incidentView =
      this.toIncidentView(
        incident,
      );

    return {
      id: incidentView.id,
      clientRequestId:
        incidentView.clientRequestId,
      incidentType:
        incidentView.incidentType,
      status: incidentView.status,
      responderStatus:
        incidentView.responderStatus,
      location: incidentView.location,
      acknowledgement:
        incidentView.acknowledgement,
      createdAt:
        incidentView.createdAt,
      updatedAt:
        incidentView.updatedAt,
      touristUserId:
        incident.touristUserId,
      priority: {
        computedPriority:
          incident.computedPriority,
        effectivePriority:
          incident.effectivePriority,
        reasons:
          incident.priorityReasons,
        signals:
          incident.prioritySignals,
        rulesetVersion:
          incident.priorityRulesetVersion,
        evaluatedAt:
          incident.priorityEvaluatedAt
            ? incident
                .priorityEvaluatedAt
                .toISOString()
            : null,
        override:
          incident
            .priorityOverridePriority &&
          incident
            .priorityOverrideReason &&
          incident
            .priorityOverrideByUserId &&
          incident.priorityOverrideAt
            ? {
                priority:
                  incident
                    .priorityOverridePriority,
                reason:
                  incident
                    .priorityOverrideReason,
                overriddenByUserId:
                  incident
                    .priorityOverrideByUserId,
                overriddenAt:
                  incident
                    .priorityOverrideAt
                    .toISOString(),
              }
            : null,
      },
      assignment:
        incident.assignedResponderUserId &&
        incident.assignedAt
          ? {
              responderUserId:
                incident
                  .assignedResponderUserId,
              assignedAt:
                incident.assignedAt
                  .toISOString(),
            }
          : null,
      resolvedAt:
        incident.resolvedAt
          ? incident.resolvedAt
              .toISOString()
          : null,
      closedAt:
        incident.closedAt
          ? incident.closedAt
              .toISOString()
          : null,
      allowedNextActions:
        this.getAllowedNextActions(
          incident.status,
          currentAssignmentState,
        ),
    };
  }

  private toIncidentPriorityEventView(
    event: IncidentPriorityEvent,
  ): IncidentPriorityEventView {
    return {
      id: event.id,
      eventType: event.eventType,
      trigger: event.trigger,
      actorUserId:
        event.actorUserId,
      computedPriority:
        event.computedPriority,
      effectivePriority:
        event.effectivePriority,
      reasons:
        event.reasons,
      signals:
        event.signals,
      rulesetVersion:
        event.rulesetVersion,
      overridePriority:
        event.overridePriority,
      actionReason:
        event.actionReason,
      createdAt:
        event.createdAt
          .toISOString(),
    };
  }

  private toIncidentStatusEventView(
    event: IncidentStatusEvent,
  ): IncidentStatusEventView {
    return {
      id: event.id,
      actorUserId:
        event.actorUserId,
      previousStatus:
        event.previousStatus,
      newStatus:
        event.newStatus,
      note: event.note,
      createdAt:
        event.createdAt
          .toISOString(),
    };
  }

  private getAllowedNextActions(
    status: IncidentStatus,
    currentAssignmentState?:
      ResponderAssignmentState,
  ): IncidentLifecycleAction[] {
    switch (status) {
      case IncidentStatus.REPORTED:
        return ['ACKNOWLEDGE'];

      case IncidentStatus.ACKNOWLEDGED:
        return ['TRIAGE'];

      case IncidentStatus.TRIAGED:
        return ['ASSIGN'];

      case IncidentStatus.ASSIGNED:
        return ['START_RESPONSE'];

      case IncidentStatus.RESPONDING:
        return currentAssignmentState ===
          ResponderAssignmentState
            .ASSIGNED
          ? ['START_RESPONSE']
          : ['RESOLVE'];

      case IncidentStatus.RESOLVED:
        return ['CLOSE'];

      case IncidentStatus.CLOSED:
        return [];
    }
  }

  private toIncidentView(
    incident: Incident,
    responderStatus:
      | TouristResponderStatus
      | null = null,
    feedbackSubmitted = false,
    feedbackDismissed = false,
  ): IncidentView {
    let location:
      | IncidentLocationView
      | null = null;

    if (
      incident.location &&
      incident.locationAccuracyM !== null &&
      incident.locationCapturedAt &&
      incident.locationSource
    ) {
      const point =
        incident.location as unknown as
          PointGeometry;

      const [
        longitude,
        latitude,
      ] = point.coordinates;

      location = {
        latitude,
        longitude,
        accuracyM:
          incident.locationAccuracyM,
        capturedAt:
          incident.locationCapturedAt
            .toISOString(),
        source:
          incident.locationSource,
      };
    }

    return {
      id: incident.id,
      clientRequestId:
        incident.clientRequestId,
      incidentType:
        incident.incidentType,
      status:
        incident.status,
      responderStatus,
      location,
      acknowledgement:
        incident.acknowledgedAt &&
        incident.acknowledgedByUserId
          ? {
              acknowledgedAt:
                incident.acknowledgedAt
                  .toISOString(),
              acknowledgedByUserId:
                incident.acknowledgedByUserId,
            }
          : null,
      feedbackSubmitted,
      feedbackDismissed,
      createdAt:
        incident.createdAt
          .toISOString(),
      updatedAt:
        incident.updatedAt
          .toISOString(),
    };
  }
}
