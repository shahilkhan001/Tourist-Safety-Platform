import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  GeographyService,
} from '../geography/geography.service';
import {
  IncidentPriorityEvent,
} from './entities/incident-priority-event.entity';
import { Incident } from './entities/incident.entity';
import {
  IncidentPriorityEventType,
  IncidentPriorityTrigger,
  IncidentStatus,
  IncidentType,
} from './incident.enums';
import {
  IncidentDeliveryPublisher,
} from './incident-delivery.publisher';
import {
  evaluateIncidentPriority,
} from './incident-priority.engine';

interface PointGeometry {
  type: 'Point';
  coordinates: [number, number];
}

const REPEATED_SOS_BURST_WINDOW_MINUTES =
  10;

const REPEATED_SOS_BURST_WINDOW_MS =
  REPEATED_SOS_BURST_WINDOW_MINUTES *
  60 *
  1000;

const REPEATED_SOS_BURST_THRESHOLD =
  3;

export interface IncidentPriorityEvaluationResult {
  incidentId: string;
  computedPriority:
    Incident['computedPriority'];
  effectivePriority:
    Incident['effectivePriority'];
  evaluatedAt: string;
  changed: boolean;
}

@Injectable()
export class IncidentPriorityService {
  private readonly logger =
    new Logger(IncidentPriorityService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly geographyService:
      GeographyService,
    private readonly deliveryPublisher:
      IncidentDeliveryPublisher,
  ) {}

  async evaluateIncident(
    incidentId: string,
    trigger: IncidentPriorityTrigger,
  ): Promise<IncidentPriorityEvaluationResult> {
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

    const evaluatedAt = new Date();

    const point =
      this.toPointGeometry(
        incident.location,
      );

    const geography =
      point
        ? await this.geographyService
            .evaluatePoint({
              latitude:
                point.coordinates[1],
              longitude:
                point.coordinates[0],
              nearbyRadiusM: 0,
              at: evaluatedAt,
            })
        : null;

    const decision =
      evaluateIncidentPriority(
        geography,
      );

    const evaluatedSignals =
      await this.resolvePrioritySignals(
        incident,
        trigger,
        evaluatedAt,
      );

    const transactionResult =
      await this.dataSource.transaction(
        async (manager) => {
          const incidentRepository =
            manager.getRepository(Incident);

          const locked =
            await incidentRepository.findOne({
              where: {
                id: incidentId,
              },
              lock: {
                mode: 'pessimistic_write',
              },
            });

          if (!locked) {
            throw new NotFoundException(
              'Incident was not found.',
            );
          }

          const reasons =
            decision.reasons.map(
              (reason) => ({
                code: reason.code,
                message: reason.message,
                riskZoneId:
                  reason.riskZoneId,
                riskZoneName:
                  reason.riskZoneName,
                riskZoneSeverity:
                  reason.riskZoneSeverity,
              }),
            );

          const signals =
            trigger ===
              IncidentPriorityTrigger
                .SOS_CREATED
              ? evaluatedSignals
              : locked.prioritySignals ??
                [];

          const effectivePriority =
            locked
              .priorityOverridePriority ??
            decision.computedPriority;

          const decisionChanged =
            locked.computedPriority !==
              decision.computedPriority ||
            locked.effectivePriority !==
              effectivePriority ||
            locked
              .priorityRulesetVersion !==
              decision.rulesetVersion ||
            !this.sameJson(
              locked.priorityReasons,
              reasons,
            );

          if (
            trigger ===
              IncidentPriorityTrigger
                .RISK_ZONE_CHANGED &&
            !decisionChanged
          ) {
            return {
              incident: locked,
              changed: false,
            };
          }

          locked.computedPriority =
            decision.computedPriority;

          locked.effectivePriority =
            effectivePriority;

          locked.priorityReasons =
            reasons;

          locked.prioritySignals =
            signals;

          locked.priorityRulesetVersion =
            decision.rulesetVersion;

          locked.priorityEvaluatedAt =
            evaluatedAt;

          const persisted =
            await incidentRepository.save(
              locked,
            );

          const eventRepository =
            manager.getRepository(
              IncidentPriorityEvent,
            );

          await eventRepository.save(
            eventRepository.create({
              incidentId:
                persisted.id,
              eventType:
                IncidentPriorityEventType
                  .EVALUATED,
              trigger,
              actorUserId: null,
              computedPriority:
                persisted
                  .computedPriority,
              effectivePriority:
                persisted
                  .effectivePriority,
              reasons,
              signals,
              rulesetVersion:
                decision.rulesetVersion,
              overridePriority:
                persisted
                  .priorityOverridePriority,
              actionReason: null,
            }),
          );

          return {
            incident: persisted,
            changed: true,
          };
        },
      );

    const saved =
      transactionResult.incident;

    if (transactionResult.changed) {
      try {
        await this.deliveryPublisher
          .publishIncidentPriorityChanged({
            incidentId: saved.id,
            touristUserId:
              saved.touristUserId,
            assignedResponderUserId:
              saved
                .assignedResponderUserId,
            updatedAt:
              saved.updatedAt
                .toISOString(),
          });
      } catch {
        this.logger.warn(
          `Incident priority delivery publication failed after persistence for incident ${saved.id}.`,
        );
      }
    }

    return {
      incidentId: saved.id,
      computedPriority:
        saved.computedPriority,
      effectivePriority:
        saved.effectivePriority,
      evaluatedAt:
        evaluatedAt.toISOString(),
      changed:
        transactionResult.changed,
    };
  }

  async recalculateOpenIncidentsAfterRiskZoneChange():
    Promise<void> {
    let incidents:
      Array<{ id: string }>;

    try {
      incidents =
        await this.dataSource
          .getRepository(Incident)
          .createQueryBuilder('incident')
          .select(
            'incident.id',
            'id',
          )
          .where(
            'incident.status <> :closed',
            {
              closed:
                IncidentStatus.CLOSED,
            },
          )
          .andWhere(
            'incident.location IS NOT NULL',
          )
          .orderBy(
            'incident.createdAt',
            'ASC',
          )
          .addOrderBy(
            'incident.id',
            'ASC',
          )
          .getRawMany<{
            id: string;
          }>();
    } catch {
      this.logger.warn(
        'Risk-zone reprioritization could not load open located incidents after the committed risk-zone change.',
      );
      return;
    }

    for (const incident of incidents) {
      try {
        await this.evaluateIncident(
          incident.id,
          IncidentPriorityTrigger
            .RISK_ZONE_CHANGED,
        );
      } catch {
        this.logger.warn(
          `Risk-zone reprioritization failed for incident ${incident.id}; the committed risk-zone change was retained.`,
        );
      }
    }
  }

  private async resolvePrioritySignals(
    incident: Incident,
    trigger: IncidentPriorityTrigger,
    evaluatedAt: Date,
  ): Promise<Record<string, unknown>[]> {
    if (
      trigger !==
      IncidentPriorityTrigger.SOS_CREATED
    ) {
      return incident.prioritySignals ?? [];
    }

    try {
      const windowStart =
        new Date(
          evaluatedAt.getTime() -
            REPEATED_SOS_BURST_WINDOW_MS,
        );

      const observedIncidentCount =
        await this.dataSource
          .getRepository(Incident)
          .createQueryBuilder(
            'candidate',
          )
          .where(
            'candidate.touristUserId = :touristUserId',
            {
              touristUserId:
                incident.touristUserId,
            },
          )
          .andWhere(
            'candidate.incidentType = :incidentType',
            {
              incidentType:
                IncidentType.SOS,
            },
          )
          .andWhere(
            'candidate.createdAt >= :windowStart',
            {
              windowStart,
            },
          )
          .andWhere(
            'candidate.createdAt <= :evaluatedAt',
            {
              evaluatedAt,
            },
          )
          .getCount();

      if (
        observedIncidentCount <
        REPEATED_SOS_BURST_THRESHOLD
      ) {
        return [];
      }

      return [
        {
          code:
            'REPEATED_SOS_BURST',
          message:
            'At least three distinct SOS incidents were submitted by this tourist account within ten minutes. Review for repeated or duplicate emergency reporting; this signal does not reduce or suppress incident priority.',
          observedIncidentCount,
          threshold:
            REPEATED_SOS_BURST_THRESHOLD,
          windowMinutes:
            REPEATED_SOS_BURST_WINDOW_MINUTES,
          observedAt:
            evaluatedAt.toISOString(),
        },
      ];
    } catch {
      this.logger.warn(
        `Incident priority signal evaluation failed for incident ${incident.id}; deterministic priority evaluation will continue without new review signals.`,
      );

      return incident.prioritySignals ?? [];
    }
  }

  private sameJson(
    left: unknown,
    right: unknown,
  ): boolean {
    return JSON.stringify(left) ===
      JSON.stringify(right);
  }

  private toPointGeometry(
    geometry: Incident['location'],
  ): PointGeometry | null {
    if (!geometry) {
      return null;
    }

    const candidate =
      geometry as unknown as {
        type?: unknown;
        coordinates?: unknown;
      };

    if (
      candidate.type !== 'Point' ||
      !Array.isArray(
        candidate.coordinates,
      ) ||
      candidate.coordinates.length !==
        2 ||
      typeof candidate.coordinates[0] !==
        'number' ||
      typeof candidate.coordinates[1] !==
        'number' ||
      !Number.isFinite(
        candidate.coordinates[0],
      ) ||
      !Number.isFinite(
        candidate.coordinates[1],
      )
    ) {
      return null;
    }

    return {
      type: 'Point',
      coordinates: [
        candidate.coordinates[0],
        candidate.coordinates[1],
      ],
    };
  }
}
