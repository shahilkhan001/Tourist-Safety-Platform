import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  DataSource,
  type EntityManager,
} from 'typeorm';
import type {
  RiskZoneCategory,
  RiskZoneSeverity,
} from '../geography/geography.enums';
import {
  GeofenceEventType,
  GeofenceState,
  LocationSource,
} from './location.enums';
import type {
  GeofenceTransitionView,
  GeofenceWarningView,
  LocationCoverageRegionView,
  LocationZoneEvaluationView,
  SubmitCurrentLocationInput,
  TouristLocationUpdateView,
} from './location.types';

const MAX_CAPTURE_FUTURE_SKEW_MS =
  5 * 60 * 1000;

interface ExistingLocationRow {
  latitude: number | string;
  longitude: number | string;
  accuracyM: number | string;
  capturedAt: Date;
}

interface CoverageRow {
  id: string;
  name: string;
  state: string | null;
  district: string | null;
  coverageType: string;
}

interface RelevantZoneRow {
  id: string;
  name: string;
  category: RiskZoneCategory;
  severity: RiskZoneSeverity;
  inside: boolean;
  distanceToBoundaryM: number | string;
  warningDistanceM: number | null;
  advisoryText: string | null;
  isSynthetic: boolean;
}

interface ExistingZoneStateRow {
  riskZoneId: string;
  riskZoneName: string;
  state: GeofenceState;
  insideNow: boolean;
}

@Injectable()
export class LocationService {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async submitCurrentLocation(
    touristUserId: string,
    input: SubmitCurrentLocationInput,
  ): Promise<TouristLocationUpdateView> {
    return this.dataSource.transaction(
      async (manager) => {
        await this.lockTourist(
          manager,
          touristUserId,
        );

        const receivedAt = new Date();

        this.assertCaptureTimestampNotFuture(
          input,
          receivedAt,
        );

        await this.assertSampleIsCurrent(
          manager,
          touristUserId,
          input,
        );

        const coverage =
          await this.findCoverageRegions(
            manager,
            input,
          );

        const relevantZones =
          coverage.length === 0
            ? []
            : await this.findRelevantZones(
                manager,
                coverage.map(
                  (region) => region.id,
                ),
                input,
                receivedAt,
              );

        const previousStates =
          await this.findPreviousStates(
            manager,
            touristUserId,
            input,
          );

        const previousStateByZone =
          new Map(
            previousStates.map((row) => [
              row.riskZoneId,
              row,
            ]),
          );

        const currentRelevantZoneIds =
          new Set(
            relevantZones.map(
              (zone) => zone.id,
            ),
          );

        const zones:
          LocationZoneEvaluationView[] = [];

        const transitions:
          GeofenceTransitionView[] = [];

        const warnings:
          GeofenceWarningView[] = [];

        for (const zone of relevantZones) {
          const currentState =
            zone.inside
              ? GeofenceState.INSIDE
              : GeofenceState.APPROACHING;

          const previous =
            previousStateByZone.get(
              zone.id,
            );

          const previousState =
            previous?.state ??
            GeofenceState.OUTSIDE;

          zones.push({
            id: zone.id,
            name: zone.name,
            category: zone.category,
            severity: zone.severity,
            state: currentState,
            previousState,
            distanceToBoundaryM:
              Number(
                zone.distanceToBoundaryM,
              ),
            warningDistanceM:
              zone.warningDistanceM,
            advisoryText:
              zone.advisoryText,
            isSynthetic:
              zone.isSynthetic,
          });

          if (
            previousState === currentState
          ) {
            continue;
          }

          await this.saveZoneState(
            manager,
            touristUserId,
            zone.id,
            currentState,
            receivedAt,
          );

          const eventType =
            this.transitionEventType(
              previousState,
              currentState,
            );

          if (eventType) {
            await this.insertEvent(
              manager,
              touristUserId,
              zone.id,
              eventType,
              previousState,
              currentState,
              receivedAt,
            );

            transitions.push({
              type: eventType,
              riskZoneId: zone.id,
              riskZoneName: zone.name,
              fromState: previousState,
              toState: currentState,
              occurredAt:
                receivedAt.toISOString(),
            });
          }

          const warning =
            this.warningForTransition(
              zone,
              previousState,
              currentState,
            );

          if (warning) {
            await this.insertEvent(
              manager,
              touristUserId,
              zone.id,
              GeofenceEventType.WARNING_SENT,
              previousState,
              currentState,
              receivedAt,
            );

            warnings.push(warning);
          }
        }

        /*
         * Reconcile zones that were previously APPROACHING or
         * INSIDE but are no longer in the current relevant set.
         *
         * This is required to detect movement away from a
         * warning area and to prevent stale active states.
         */
        for (
          const previous
          of previousStates
        ) {
          if (
            previous.state ===
              GeofenceState.OUTSIDE ||
            currentRelevantZoneIds.has(
              previous.riskZoneId,
            )
          ) {
            continue;
          }

          await this.saveZoneState(
            manager,
            touristUserId,
            previous.riskZoneId,
            GeofenceState.OUTSIDE,
            receivedAt,
          );

          /*
           * EXITED represents leaving the actual mapped
           * polygon. If a zone merely became inactive or
           * expired while the tourist is still geometrically
           * inside it, clear the operational state without
           * falsely claiming that the tourist exited.
           */
          if (
            previous.state ===
              GeofenceState.INSIDE &&
            !previous.insideNow
          ) {
            await this.insertEvent(
              manager,
              touristUserId,
              previous.riskZoneId,
              GeofenceEventType.EXITED,
              previous.state,
              GeofenceState.OUTSIDE,
              receivedAt,
            );

            transitions.push({
              type:
                GeofenceEventType.EXITED,
              riskZoneId:
                previous.riskZoneId,
              riskZoneName:
                previous.riskZoneName,
              fromState:
                previous.state,
              toState:
                GeofenceState.OUTSIDE,
              occurredAt:
                receivedAt.toISOString(),
            });
          }
        }

        await this.saveCurrentLocation(
          manager,
          touristUserId,
          input,
          receivedAt,
        );

        return {
          currentLocation: {
            latitude: input.latitude,
            longitude: input.longitude,
            accuracyM: input.accuracyM,
            capturedAt:
              input.capturedAt.toISOString(),
            receivedAt:
              receivedAt.toISOString(),
            source:
              LocationSource.BROWSER_GEOLOCATION,
          },
          coverage: {
            available:
              coverage.length > 0,
            regions: coverage,
          },
          overallState:
            this.overallState(
              coverage.length > 0,
              zones,
            ),
          zones,
          transitions,
          warnings,
        };
      },
    );
  }

  private assertCaptureTimestampNotFuture(
    input: SubmitCurrentLocationInput,
    receivedAt: Date,
  ): void {
    const futureSkewMs =
      input.capturedAt.getTime() -
      receivedAt.getTime();

    if (
      futureSkewMs >
      MAX_CAPTURE_FUTURE_SKEW_MS
    ) {
      throw new BadRequestException(
        'capturedAt is too far in the future.',
      );
    }
  }

  private async lockTourist(
    manager: EntityManager,
    touristUserId: string,
  ): Promise<void> {
    const rows =
      await manager.query<
        Array<{ id: string }>
      >(
        `
          SELECT id
          FROM users
          WHERE id = $1
          FOR UPDATE
        `,
        [touristUserId],
      );

    if (rows.length !== 1) {
      throw new InternalServerErrorException(
        'Authenticated tourist account was not found.',
      );
    }
  }

  private async assertSampleIsCurrent(
    manager: EntityManager,
    touristUserId: string,
    input: SubmitCurrentLocationInput,
  ): Promise<void> {
    const rows =
      await manager.query<
        ExistingLocationRow[]
      >(
        `
          SELECT
            ST_Y(geometry)
              AS latitude,
            ST_X(geometry)
              AS longitude,
            accuracy_m
              AS "accuracyM",
            captured_at
              AS "capturedAt"
          FROM current_locations
          WHERE tourist_user_id = $1
        `,
        [touristUserId],
      );

    const current = rows[0];

    if (!current) {
      return;
    }

    const capturedDifference =
      input.capturedAt.getTime() -
      current.capturedAt.getTime();

    if (capturedDifference < 0) {
      throw new ConflictException(
        'Location sample is older than the current location.',
      );
    }

    if (capturedDifference !== 0) {
      return;
    }

    const sameSample =
      Number(current.latitude) ===
        input.latitude &&
      Number(current.longitude) ===
        input.longitude &&
      Number(current.accuracyM) ===
        input.accuracyM;

    if (!sameSample) {
      throw new ConflictException(
        'Location sample timestamp conflicts with the current location.',
      );
    }
  }

  private async findCoverageRegions(
    manager: EntityManager,
    input: SubmitCurrentLocationInput,
  ): Promise<LocationCoverageRegionView[]> {
    const rows =
      await manager.query<
        CoverageRow[]
      >(
        `
          WITH input_point AS (
            SELECT ST_SetSRID(
              ST_MakePoint($1, $2),
              4326
            ) AS geometry
          )
          SELECT
            region.id,
            region.name,
            region.state,
            region.district,
            region.coverage_type
              AS "coverageType"
          FROM coverage_regions region
          CROSS JOIN input_point
          WHERE region.is_active = true
            AND ST_Covers(
              region.geometry,
              input_point.geometry
            )
          ORDER BY
            region.name,
            region.id
        `,
        [
          input.longitude,
          input.latitude,
        ],
      );

    return rows;
  }

  private async findRelevantZones(
    manager: EntityManager,
    coverageRegionIds: string[],
    input: SubmitCurrentLocationInput,
    evaluatedAt: Date,
  ): Promise<RelevantZoneRow[]> {
    return manager.query<
      RelevantZoneRow[]
    >(
      `
        WITH input_point AS (
          SELECT ST_SetSRID(
            ST_MakePoint($1, $2),
            4326
          ) AS geometry
        )
        SELECT
          zone.id,
          zone.name,
          zone.category,
          zone.severity,
          ST_Covers(
            zone.geometry,
            input_point.geometry
          ) AS inside,
          ST_Distance(
            ST_Boundary(
              zone.geometry
            )::geography,
            input_point.geometry::geography
          ) AS "distanceToBoundaryM",
          zone.warning_distance_m
            AS "warningDistanceM",
          zone.advisory_text
            AS "advisoryText",
          zone.is_synthetic
            AS "isSynthetic"
        FROM risk_zones zone
        CROSS JOIN input_point
        WHERE zone.is_active = true
          AND zone.coverage_region_id =
            ANY($4::uuid[])
          AND (
            zone.valid_from IS NULL
            OR zone.valid_from <=
              $3::timestamptz
          )
          AND (
            zone.valid_until IS NULL
            OR $3::timestamptz <
              zone.valid_until
          )
          AND (
            ST_Covers(
              zone.geometry,
              input_point.geometry
            )
            OR (
              zone.warning_distance_m
                IS NOT NULL
              AND ST_DWithin(
                zone.geometry::geography,
                input_point.geometry::geography,
                zone.warning_distance_m
              )
            )
          )
        ORDER BY
          CASE
            WHEN ST_Covers(
              zone.geometry,
              input_point.geometry
            )
            THEN 0
            ELSE 1
          END,
          ST_Distance(
            zone.geometry::geography,
            input_point.geometry::geography
          ),
          zone.name,
          zone.id
      `,
      [
        input.longitude,
        input.latitude,
        evaluatedAt.toISOString(),
        coverageRegionIds,
      ],
    );
  }

  private async findPreviousStates(
    manager: EntityManager,
    touristUserId: string,
    input: SubmitCurrentLocationInput,
  ): Promise<ExistingZoneStateRow[]> {
    return manager.query<
      ExistingZoneStateRow[]
    >(
      `
        WITH input_point AS (
          SELECT ST_SetSRID(
            ST_MakePoint($2, $3),
            4326
          ) AS geometry
        )
        SELECT
          state.risk_zone_id
            AS "riskZoneId",
          zone.name
            AS "riskZoneName",
          state.state,
          ST_Covers(
            zone.geometry,
            input_point.geometry
          ) AS "insideNow"
        FROM tourist_zone_states state
        INNER JOIN risk_zones zone
          ON zone.id =
            state.risk_zone_id
        CROSS JOIN input_point
        WHERE state.tourist_user_id = $1
        ORDER BY state.risk_zone_id
      `,
      [
        touristUserId,
        input.longitude,
        input.latitude,
      ],
    );
  }

  private async saveZoneState(
    manager: EntityManager,
    touristUserId: string,
    riskZoneId: string,
    state: GeofenceState,
    transitionAt: Date,
  ): Promise<void> {
    await manager.query(
      `
        INSERT INTO tourist_zone_states (
          tourist_user_id,
          risk_zone_id,
          state,
          last_transition_at,
          created_at,
          updated_at
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $4,
          $4
        )
        ON CONFLICT (
          tourist_user_id,
          risk_zone_id
        )
        DO UPDATE SET
          state = EXCLUDED.state,
          last_transition_at =
            EXCLUDED.last_transition_at,
          updated_at =
            EXCLUDED.updated_at
      `,
      [
        touristUserId,
        riskZoneId,
        state,
        transitionAt.toISOString(),
      ],
    );
  }

  private async insertEvent(
    manager: EntityManager,
    touristUserId: string,
    riskZoneId: string,
    eventType: GeofenceEventType,
    fromState: GeofenceState,
    toState: GeofenceState,
    occurredAt: Date,
  ): Promise<void> {
    await manager.query(
      `
        INSERT INTO geofence_events (
          tourist_user_id,
          risk_zone_id,
          event_type,
          from_state,
          to_state,
          created_at
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6
        )
      `,
      [
        touristUserId,
        riskZoneId,
        eventType,
        fromState,
        toState,
        occurredAt.toISOString(),
      ],
    );
  }

  private async saveCurrentLocation(
    manager: EntityManager,
    touristUserId: string,
    input: SubmitCurrentLocationInput,
    receivedAt: Date,
  ): Promise<void> {
    await manager.query(
      `
        INSERT INTO current_locations (
          tourist_user_id,
          geometry,
          accuracy_m,
          captured_at,
          received_at,
          source
        )
        VALUES (
          $1,
          ST_SetSRID(
            ST_MakePoint($2, $3),
            4326
          ),
          $4,
          $5,
          $6,
          $7
        )
        ON CONFLICT (tourist_user_id)
        DO UPDATE SET
          geometry = EXCLUDED.geometry,
          accuracy_m =
            EXCLUDED.accuracy_m,
          captured_at =
            EXCLUDED.captured_at,
          received_at =
            EXCLUDED.received_at,
          source =
            EXCLUDED.source
      `,
      [
        touristUserId,
        input.longitude,
        input.latitude,
        input.accuracyM,
        input.capturedAt.toISOString(),
        receivedAt.toISOString(),
        LocationSource.BROWSER_GEOLOCATION,
      ],
    );
  }

  private transitionEventType(
    previousState: GeofenceState,
    currentState: GeofenceState,
  ): GeofenceEventType | null {
    if (
      currentState ===
      GeofenceState.INSIDE
    ) {
      return GeofenceEventType.ENTERED;
    }

    if (
      previousState ===
        GeofenceState.INSIDE &&
      currentState ===
        GeofenceState.APPROACHING
    ) {
      return GeofenceEventType.EXITED;
    }

    if (
      previousState ===
        GeofenceState.OUTSIDE &&
      currentState ===
        GeofenceState.APPROACHING
    ) {
      return GeofenceEventType.APPROACH_STARTED;
    }

    return null;
  }

  private warningForTransition(
    zone: RelevantZoneRow,
    previousState: GeofenceState,
    currentState: GeofenceState,
  ): GeofenceWarningView | null {
    if (
      currentState ===
        GeofenceState.APPROACHING &&
      previousState ===
        GeofenceState.OUTSIDE
    ) {
      const distance =
        Math.max(
          0,
          Math.round(
            Number(
              zone.distanceToBoundaryM,
            ),
          ),
        );

      return {
        type: 'APPROACH',
        riskZoneId: zone.id,
        riskZoneName: zone.name,
        message:
          `Risk zone ahead: ${zone.name}. ` +
          `You are approximately ${distance} m ` +
          'from the mapped boundary.',
      };
    }

    if (
      currentState ===
        GeofenceState.INSIDE &&
      previousState !==
        GeofenceState.INSIDE
    ) {
      return {
        type: 'ENTRY',
        riskZoneId: zone.id,
        riskZoneName: zone.name,
        message:
          'You have entered the mapped risk zone: ' +
          `${zone.name}.`,
      };
    }

    return null;
  }

  private overallState(
    coverageAvailable: boolean,
    zones: LocationZoneEvaluationView[],
  ): GeofenceState | null {
    if (!coverageAvailable) {
      return null;
    }

    if (
      zones.some(
        (zone) =>
          zone.state ===
          GeofenceState.INSIDE,
      )
    ) {
      return GeofenceState.INSIDE;
    }

    if (
      zones.some(
        (zone) =>
          zone.state ===
          GeofenceState.APPROACHING,
      )
    ) {
      return GeofenceState.APPROACHING;
    }

    return GeofenceState.OUTSIDE;
  }
}
