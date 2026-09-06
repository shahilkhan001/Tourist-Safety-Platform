import {
  BadRequestException,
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
import { User } from '../accounts/entities/user.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { CurrentLocation } from '../location/entities/current-location.entity';
import {
  IncidentLocationSource,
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
import { Incident } from './entities/incident.entity';
import type {
  IncidentAcknowledgementResultView,
  IncidentLocationView,
  IncidentView,
  SocIncidentView,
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

@Injectable()
export class IncidentsService {
  private readonly logger =
    new Logger(IncidentsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly deliveryPublisher:
      IncidentDeliveryPublisher,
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

  async acknowledgeIncident(
    incidentId: string,
    actorUserId: string,
  ): Promise<IncidentAcknowledgementResultView> {
    return this.dataSource.transaction(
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
    };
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
