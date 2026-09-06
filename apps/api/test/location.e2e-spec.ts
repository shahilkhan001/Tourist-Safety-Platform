import type {
  INestApplication,
} from '@nestjs/common';
import {
  Test,
  type TestingModule,
} from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  UserRole,
  UserStatus,
} from '../src/accounts/account.enums';
import { AppModule } from '../src/app.module';
import type {
  AuthProvider,
  VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import { AUTH_PROVIDER } from '../src/auth/auth.constants';
import { configureApplication } from '../src/configure-app';

const applicationUserId =
  '80000000-0000-4000-8000-000000000001';

const authUserId =
  '80000000-0000-4000-8000-000000000002';

const coverageRegionId =
  '80000000-0000-4000-8000-000000000003';

const riskZoneId =
  '80000000-0000-4000-8000-000000000004';

const validToken =
  'valid-stage6-location-token';

describe('Tourist location and geofencing API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let sampleTimeMs: number;

  const identity: VerifiedAuthIdentity = {
    authUserId,
    email: 'stage6-location@example.com',
    authenticationMethods: [],
  };

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        if (accessToken !== validToken) {
          throw new Error(
            'Unexpected token in Stage 6 location test.',
          );
        }

        return identity;
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(AUTH_PROVIDER)
        .useValue(authProvider)
        .compile();

    app =
      moduleFixture.createNestApplication();

    configureApplication(app);

    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(`
      TRUNCATE TABLE
        geofence_events,
        tourist_zone_states,
        current_locations,
        audit_logs,
        risk_zones,
        coverage_regions,
        account_deletion_requests,
        emergency_contacts,
        tourist_profiles,
        users
      CASCADE
    `);

    jest.clearAllMocks();

    sampleTimeMs = Date.now() - 60_000;
  });

  afterAll(async () => {
    await app.close();
  });

  async function insertApplicationUser(
    role: UserRole = UserRole.TOURIST,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO users (
          id,
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3, $4)
      `,
      [
        applicationUserId,
        authUserId,
        role,
        UserStatus.ACTIVE,
      ],
    );
  }

  async function insertCoverageAndZone():
    Promise<void> {
    await dataSource.query(
      `
        INSERT INTO coverage_regions (
          id,
          name,
          state,
          district,
          coverage_type,
          geometry,
          source_metadata,
          is_active
        )
        VALUES (
          $1,
          'Stage 6 Test Coverage',
          'Sikkim',
          'Gangtok',
          'HAZARD_DATASET',
          ST_Multi(
            ST_MakeEnvelope(
              88.60,
              27.30,
              88.70,
              27.40,
              4326
            )
          ),
          '{"source":"synthetic-stage6-e2e"}'::jsonb,
          true
        )
      `,
      [coverageRegionId],
    );

    await dataSource.query(
      `
        INSERT INTO risk_zones (
          id,
          coverage_region_id,
          name,
          description,
          category,
          severity,
          geometry,
          warning_distance_m,
          advisory_text,
          source,
          source_reference,
          is_synthetic,
          is_active
        )
        VALUES (
          $1,
          $2,
          'Stage 6 Landslide Test Zone',
          'Synthetic geofence transition fixture.',
          'LANDSLIDE',
          'HIGH',
          ST_Multi(
            ST_MakeEnvelope(
              88.62,
              27.32,
              88.63,
              27.33,
              4326
            )
          ),
          1000,
          'Use caution near this synthetic test zone.',
          'Synthetic Stage 6 E2E fixture',
          'location.e2e-spec.ts',
          true,
          true
        )
      `,
      [
        riskZoneId,
        coverageRegionId,
      ],
    );
  }

  function capturedAt(
    offsetSeconds: number,
  ): string {
    return new Date(
      sampleTimeMs +
        offsetSeconds * 1000,
    ).toISOString();
  }

  function locationBody(
    latitude: number,
    longitude: number,
    offsetSeconds: number,
  ) {
    return {
      latitude,
      longitude,
      accuracyM: 12.5,
      capturedAt:
        capturedAt(offsetSeconds),
    };
  }

  function submitLocation(
    body: ReturnType<
      typeof locationBody
    >,
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/location')
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .send(body);
  }

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/location')
      .send(
        locationBody(
          27.325,
          88.615,
          0,
        ),
      )
      .expect(401);
  });

  it('allows only Tourist accounts', async () => {
    await insertApplicationUser(
      UserRole.SOC_OPERATOR,
    );

    await submitLocation(
      locationBody(
        27.325,
        88.615,
        0,
      ),
    ).expect(403);
  });

  it('rejects malformed and unexpected request data', async () => {
    await insertApplicationUser();

    await request(app.getHttpServer())
      .post('/api/v1/location')
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .send({
        latitude: 91,
        longitude: 88.615,
        accuracyM: 10,
        capturedAt: capturedAt(0),
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/location')
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .send({
        ...locationBody(
          27.325,
          88.615,
          0,
        ),
        nearbyRadiusM: 1,
      })
      .expect(400);
  });

  it('persists current location without claiming an unsupported area is safe', async () => {
    await insertApplicationUser();

    const response =
      await submitLocation(
        locationBody(
          27.14,
          83.56,
          0,
        ),
      ).expect(200);

    expect(response.body).toMatchObject({
      coverage: {
        available: false,
        regions: [],
      },
      overallState: null,
      zones: [],
      transitions: [],
      warnings: [],
    });

    const rows =
      await dataSource.query<
        Array<{
          touristUserId: string;
          latitude: number | string;
          longitude: number | string;
          accuracyM: number | string;
          source: string;
        }>
      >(
        `
          SELECT
            tourist_user_id
              AS "touristUserId",
            ST_Y(geometry)
              AS latitude,
            ST_X(geometry)
              AS longitude,
            accuracy_m
              AS "accuracyM",
            source
          FROM current_locations
        `,
      );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      touristUserId:
        applicationUserId,
      source:
        'BROWSER_GEOLOCATION',
    });

    expect(
      Number(rows[0].latitude),
    ).toBeCloseTo(27.14);

    expect(
      Number(rows[0].longitude),
    ).toBeCloseTo(83.56);

    expect(
      Number(rows[0].accuracyM),
    ).toBeCloseTo(12.5);
  });

  it('creates one approach warning on OUTSIDE to APPROACHING and suppresses duplicates', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    const first =
      await submitLocation(
        locationBody(
          27.325,
          88.615,
          0,
        ),
      ).expect(200);

    expect(first.body).toMatchObject({
      coverage: {
        available: true,
      },
      overallState: 'APPROACHING',
    });

    expect(first.body.zones).toHaveLength(1);

    expect(first.body.zones[0]).toMatchObject({
      id: riskZoneId,
      state: 'APPROACHING',
      previousState: 'OUTSIDE',
      severity: 'HIGH',
      category: 'LANDSLIDE',
      warningDistanceM: 1000,
      isSynthetic: true,
    });

    expect(first.body.transitions).toEqual([
      expect.objectContaining({
        type: 'APPROACH_STARTED',
        riskZoneId,
        fromState: 'OUTSIDE',
        toState: 'APPROACHING',
      }),
    ]);

    expect(first.body.warnings).toEqual([
      expect.objectContaining({
        type: 'APPROACH',
        riskZoneId,
      }),
    ]);

    const duplicate =
      await submitLocation(
        locationBody(
          27.325,
          88.615,
          1,
        ),
      ).expect(200);

    expect(duplicate.body.overallState)
      .toBe('APPROACHING');

    expect(duplicate.body.transitions)
      .toEqual([]);

    expect(duplicate.body.warnings)
      .toEqual([]);

    const stateRows =
      await dataSource.query<
        Array<{
          state: string;
        }>
      >(
        `
          SELECT state
          FROM tourist_zone_states
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(stateRows).toEqual([
      {
        state: 'APPROACHING',
      },
    ]);

    const events =
      await dataSource.query<
        Array<{
          eventType: string;
        }>
      >(
        `
          SELECT
            event_type
              AS "eventType"
          FROM geofence_events
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
          ORDER BY created_at, id
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(
      events.map(
        (event) => event.eventType,
      ).sort(),
    ).toEqual(
      [
        'APPROACH_STARTED',
        'WARNING_SENT',
      ].sort(),
    );
  });

  it('creates entry and exit transitions without duplicate entry warnings', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    await submitLocation(
      locationBody(
        27.325,
        88.615,
        0,
      ),
    ).expect(200);

    const entry =
      await submitLocation(
        locationBody(
          27.325,
          88.625,
          1,
        ),
      ).expect(200);

    expect(entry.body.overallState)
      .toBe('INSIDE');

    expect(entry.body.transitions).toEqual([
      expect.objectContaining({
        type: 'ENTERED',
        riskZoneId,
        fromState: 'APPROACHING',
        toState: 'INSIDE',
      }),
    ]);

    expect(entry.body.warnings).toEqual([
      expect.objectContaining({
        type: 'ENTRY',
        riskZoneId,
      }),
    ]);

    const repeatedInside =
      await submitLocation(
        locationBody(
          27.325,
          88.625,
          2,
        ),
      ).expect(200);

    expect(repeatedInside.body.transitions)
      .toEqual([]);

    expect(repeatedInside.body.warnings)
      .toEqual([]);

    const exit =
      await submitLocation(
        locationBody(
          27.35,
          88.66,
          3,
        ),
      ).expect(200);

    expect(exit.body.overallState)
      .toBe('OUTSIDE');

    expect(exit.body.zones)
      .toEqual([]);

    expect(exit.body.warnings)
      .toEqual([]);

    expect(exit.body.transitions).toEqual([
      expect.objectContaining({
        type: 'EXITED',
        riskZoneId,
        fromState: 'INSIDE',
        toState: 'OUTSIDE',
      }),
    ]);

    const stateRows =
      await dataSource.query<
        Array<{ state: string }>
      >(
        `
          SELECT state
          FROM tourist_zone_states
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(stateRows).toEqual([
      {
        state: 'OUTSIDE',
      },
    ]);

    const eventRows =
      await dataSource.query<
        Array<{
          eventType: string;
        }>
      >(
        `
          SELECT
            event_type
              AS "eventType"
          FROM geofence_events
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(
      eventRows.map(
        (event) => event.eventType,
      ).sort(),
    ).toEqual(
      [
        'APPROACH_STARTED',
        'WARNING_SENT',
        'ENTERED',
        'WARNING_SENT',
        'EXITED',
      ].sort(),
    );
  });

  it('supports direct OUTSIDE to INSIDE entry', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    const response =
      await submitLocation(
        locationBody(
          27.325,
          88.625,
          0,
        ),
      ).expect(200);

    expect(response.body.overallState)
      .toBe('INSIDE');

    expect(response.body.zones[0])
      .toMatchObject({
        id: riskZoneId,
        previousState: 'OUTSIDE',
        state: 'INSIDE',
      });

    expect(response.body.transitions)
      .toEqual([
        expect.objectContaining({
          type: 'ENTERED',
          fromState: 'OUTSIDE',
          toState: 'INSIDE',
        }),
      ]);

    expect(response.body.warnings)
      .toEqual([
        expect.objectContaining({
          type: 'ENTRY',
          riskZoneId,
        }),
      ]);
  });

  it('accepts an exact retry without generating duplicate warnings', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    const body =
      locationBody(
        27.325,
        88.615,
        0,
      );

    await submitLocation(body)
      .expect(200);

    const retry =
      await submitLocation(body)
        .expect(200);

    expect(retry.body.transitions)
      .toEqual([]);

    expect(retry.body.warnings)
      .toEqual([]);

    const rows =
      await dataSource.query<
        Array<{ count: string }>
      >(
        `
          SELECT count(*)::text AS count
          FROM geofence_events
          WHERE tourist_user_id = $1
        `,
        [applicationUserId],
      );

    expect(rows[0].count).toBe('2');
  });

  it('rejects a location sample that is too far in the future without persisting it', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    const futureCapturedAt =
      new Date(
        Date.now() +
          10 * 60 * 1000,
      ).toISOString();

    await request(app.getHttpServer())
      .post('/api/v1/location')
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .send({
        latitude: 27.325,
        longitude: 88.625,
        accuracyM: 12.5,
        capturedAt: futureCapturedAt,
      })
      .expect(400);

    const rows =
      await dataSource.query<
        Array<{
          count: string;
        }>
      >(
        `
          SELECT count(*)::text AS count
          FROM current_locations
          WHERE tourist_user_id = $1
        `,
        [applicationUserId],
      );

    expect(rows[0].count).toBe('0');

    const events =
      await dataSource.query<
        Array<{
          count: string;
        }>
      >(
        `
          SELECT count(*)::text AS count
          FROM geofence_events
          WHERE tourist_user_id = $1
        `,
        [applicationUserId],
      );

    expect(events[0].count).toBe('0');
  });

  it('rejects stale and same-timestamp conflicting samples without replacing CurrentLocation', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    await submitLocation(
      locationBody(
        27.325,
        88.625,
        10,
      ),
    ).expect(200);

    await submitLocation(
      locationBody(
        27.325,
        88.615,
        9,
      ),
    ).expect(409);

    await submitLocation(
      locationBody(
        27.326,
        88.626,
        10,
      ),
    ).expect(409);

    const rows =
      await dataSource.query<
        Array<{
          latitude: number | string;
          longitude: number | string;
          capturedAt: Date;
        }>
      >(
        `
          SELECT
            ST_Y(geometry)
              AS latitude,
            ST_X(geometry)
              AS longitude,
            captured_at
              AS "capturedAt"
          FROM current_locations
          WHERE tourist_user_id = $1
        `,
        [applicationUserId],
      );

    expect(rows).toHaveLength(1);

    expect(
      Number(rows[0].latitude),
    ).toBeCloseTo(27.325);

    expect(
      Number(rows[0].longitude),
    ).toBeCloseTo(88.625);

    expect(
      rows[0].capturedAt.toISOString(),
    ).toBe(capturedAt(10));
  });

  it('serializes concurrent first samples and emits only one approach warning', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    const body =
      locationBody(
        27.325,
        88.615,
        0,
      );

    const [first, second] =
      await Promise.all([
        submitLocation(body).expect(200),
        submitLocation(body).expect(200),
      ]);

    expect(first.body.overallState)
      .toBe('APPROACHING');

    expect(second.body.overallState)
      .toBe('APPROACHING');

    expect(
      [
        first.body.transitions.length,
        second.body.transitions.length,
      ].sort(),
    ).toEqual([0, 1]);

    expect(
      [
        first.body.warnings.length,
        second.body.warnings.length,
      ].sort(),
    ).toEqual([0, 1]);

    const rows =
      await dataSource.query<
        Array<{
          eventType: string;
        }>
      >(
        `
          SELECT
            event_type AS "eventType"
          FROM geofence_events
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(
      rows.map(
        (row) => row.eventType,
      ).sort(),
    ).toEqual(
      [
        'APPROACH_STARTED',
        'WARNING_SENT',
      ].sort(),
    );
  });

  it('treats a point on the mapped polygon boundary as INSIDE', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    const response =
      await submitLocation(
        locationBody(
          27.325,
          88.62,
          0,
        ),
      ).expect(200);

    expect(response.body.overallState)
      .toBe('INSIDE');

    expect(response.body.zones)
      .toHaveLength(1);

    expect(response.body.zones[0])
      .toMatchObject({
        id: riskZoneId,
        previousState: 'OUTSIDE',
        state: 'INSIDE',
      });

    expect(response.body.transitions)
      .toEqual([
        expect.objectContaining({
          type: 'ENTERED',
          riskZoneId,
          fromState: 'OUTSIDE',
          toState: 'INSIDE',
        }),
      ]);

    expect(response.body.warnings)
      .toEqual([
        expect.objectContaining({
          type: 'ENTRY',
          riskZoneId,
        }),
      ]);
  });

  it('records INSIDE to APPROACHING as EXITED without immediately sending an approach warning', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    await submitLocation(
      locationBody(
        27.325,
        88.625,
        0,
      ),
    ).expect(200);

    const response =
      await submitLocation(
        locationBody(
          27.325,
          88.615,
          1,
        ),
      ).expect(200);

    expect(response.body.overallState)
      .toBe('APPROACHING');

    expect(response.body.zones)
      .toHaveLength(1);

    expect(response.body.zones[0])
      .toMatchObject({
        id: riskZoneId,
        previousState: 'INSIDE',
        state: 'APPROACHING',
      });

    expect(response.body.transitions)
      .toEqual([
        expect.objectContaining({
          type: 'EXITED',
          riskZoneId,
          fromState: 'INSIDE',
          toState: 'APPROACHING',
        }),
      ]);

    expect(response.body.warnings)
      .toEqual([]);

    const rows =
      await dataSource.query<
        Array<{
          state: string;
        }>
      >(
        `
          SELECT state
          FROM tourist_zone_states
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(rows).toEqual([
      {
        state: 'APPROACHING',
      },
    ]);
  });

  it('resets APPROACHING to OUTSIDE without creating a false transition or warning', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    await submitLocation(
      locationBody(
        27.325,
        88.615,
        0,
      ),
    ).expect(200);

    const response =
      await submitLocation(
        locationBody(
          27.325,
          88.60,
          1,
        ),
      ).expect(200);

    expect(response.body.coverage)
      .toMatchObject({
        available: true,
      });

    expect(response.body.overallState)
      .toBe('OUTSIDE');

    expect(response.body.zones)
      .toEqual([]);

    expect(response.body.transitions)
      .toEqual([]);

    expect(response.body.warnings)
      .toEqual([]);

    const states =
      await dataSource.query<
        Array<{
          state: string;
        }>
      >(
        `
          SELECT state
          FROM tourist_zone_states
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(states).toEqual([
      {
        state: 'OUTSIDE',
      },
    ]);

    const events =
      await dataSource.query<
        Array<{
          eventType: string;
        }>
      >(
        `
          SELECT
            event_type AS "eventType"
          FROM geofence_events
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(
      events.map(
        (event) => event.eventType,
      ).sort(),
    ).toEqual(
      [
        'APPROACH_STARTED',
        'WARNING_SENT',
      ].sort(),
    );
  });

  it('does not turn zone expiry into a false physical EXITED event', async () => {
    await insertApplicationUser();
    await insertCoverageAndZone();

    await submitLocation(
      locationBody(
        27.325,
        88.625,
        0,
      ),
    ).expect(200);

    await dataSource.query(
      `
        UPDATE risk_zones
        SET valid_until = now() - interval '1 second'
        WHERE id = $1
      `,
      [riskZoneId],
    );

    const response =
      await submitLocation(
        locationBody(
          27.325,
          88.625,
          1,
        ),
      ).expect(200);

    expect(response.body.overallState)
      .toBe('OUTSIDE');

    expect(response.body.transitions)
      .toEqual([]);

    expect(response.body.warnings)
      .toEqual([]);

    const rows =
      await dataSource.query<
        Array<{
          state: string;
        }>
      >(
        `
          SELECT state
          FROM tourist_zone_states
          WHERE tourist_user_id = $1
            AND risk_zone_id = $2
        `,
        [
          applicationUserId,
          riskZoneId,
        ],
      );

    expect(rows).toEqual([
      {
        state: 'OUTSIDE',
      },
    ]);
  });
});
