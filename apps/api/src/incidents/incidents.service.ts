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
} from './incident-input.schemas';
import {
  IncidentDeliveryPublisher,
} from './incident-delivery.publisher';
import {
  IncidentPriorityService,
} from './incident-priority.service';
import { Incident } from './entities/incident.entity';
import {
  IncidentPriorityEvent,
} from './entities/incident-priority-event.entity';
import { IncidentStatusEvent } from './entities/incident-status-event.entity';
import type {
  IncidentAcknowledgementResultView,
  IncidentLifecycleAction,
  IncidentLocationView,
  IncidentPriorityEventView,
  IncidentPriorityOverrideResultView,
  IncidentStatusEventView,
  IncidentTransitionResultView,
  IncidentView,
  SocIncidentDetailView,
  SocIncidentView,
  SocResponderOptionView,
  SosSubmissionView,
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

    return incidents.map(
      (incident) =>
        this.toIncidentView(incident),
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

    return incidents.map(
      (incident) =>
        this.toSocIncidentView(
          incident,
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

        return {
          ...this.toSocIncidentView(
            incident,
          ),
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

    return responders.map(
      (responder) => ({
        userId: responder.id,
      }),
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

          incident
            .assignedResponderUserId =
            responder.id;

          incident.assignedAt =
            transitionedAt;
        },
      },
    );
  }

  async startIncidentResponse(
    incidentId: string,
    actorUserId: string,
    note: string,
  ): Promise<IncidentTransitionResultView> {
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
      },
    );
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
        prepare: (
          _manager,
          incident,
          transitionedAt,
        ) => {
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

  private toSocIncidentView(
    incident: Incident,
  ): SocIncidentView {
    return {
      ...this.toIncidentView(
        incident,
      ),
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
        return ['RESOLVE'];

      case IncidentStatus.RESOLVED:
        return ['CLOSE'];

      case IncidentStatus.CLOSED:
        return [];
    }
  }

  private toIncidentView(
    incident: Incident,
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
      createdAt:
        incident.createdAt
          .toISOString(),
      updatedAt:
        incident.updatedAt
          .toISOString(),
    };
  }
}
