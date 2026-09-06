import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  AuthProviderError,
  AuthProviderErrorCode,
  type AuthProvider,
  type VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import { AUTH_PROVIDER } from '../src/auth/auth.constants';
import {
  AccountDeletionStatus,
  UserRole,
  UserStatus,
} from '../src/accounts/account.enums';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-app';

const authUserId = '66666666-6666-4666-8666-666666666666';

const validToken = 'valid-account-deletion-token';

const confirmationBody = {
  confirmation: 'DELETE MY ACCOUNT',
};

describe('Account deletion (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let identity: VerifiedAuthIdentity;

  const deleteAuthUser = jest.fn(async (_authUserId: string): Promise<void> => {
    return;
  });

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (accessToken: string): Promise<VerifiedAuthIdentity> => {
        if (accessToken !== validToken) {
          throw new AuthProviderError(
            AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED,
          );
        }

        return identity;
      },
    ),
    deleteAuthUser,
  };

  beforeEach(async () => {
    identity = {
      authUserId,
      email: 'deletion-test@example.com',
      authenticationMethods: [
        {
          method: 'password',
          timestamp: Math.floor(Date.now() / 1000),
        },
      ],
    };

    deleteAuthUser.mockReset();
    deleteAuthUser.mockResolvedValue(undefined);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_PROVIDER)
      .useValue(authProvider)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApplication(app);
    await app.init();

    dataSource = app.get(DataSource);

    await dataSource.query(`
      TRUNCATE TABLE
        geofence_events,
        tourist_zone_states,
        current_locations,
        risk_zones,
        coverage_regions,
        account_deletion_requests,
        emergency_contacts,
        tourist_profiles,
        users
      CASCADE
    `);

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  async function bootstrap(): Promise<void> {
    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200);
  }

  async function requestDeletion(expectedStatus: number) {
    return request(app.getHttpServer())
      .post('/api/v1/me/account-deletion')
      .set('Authorization', `Bearer ${validToken}`)
      .send(confirmationBody)
      .expect(expectedStatus);
  }

  it('requires explicit final confirmation', async () => {
    await bootstrap();

    await request(app.getHttpServer())
      .post('/api/v1/me/account-deletion')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        confirmation: 'DELETE',
      })
      .expect(400);

    expect(deleteAuthUser).not.toHaveBeenCalled();

    const rows = await dataSource.query<Array<{ status: UserStatus }>>(
      `
        SELECT status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(rows).toEqual([
      {
        status: UserStatus.ACTIVE,
      },
    ]);
  });

  it('requires a recent password authentication', async () => {
    await bootstrap();

    identity = {
      ...identity,
      authenticationMethods: [
        {
          method: 'password',
          timestamp: Math.floor(Date.now() / 1000) - 301,
        },
      ],
    };

    await requestDeletion(403);

    expect(deleteAuthUser).not.toHaveBeenCalled();

    const rows = await dataSource.query<Array<{ status: UserStatus }>>(
      `
        SELECT status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(rows).toEqual([
      {
        status: UserStatus.ACTIVE,
      },
    ]);
  });

  it('deletes provider access, removes current profile PII, and leaves an application tombstone', async () => {
    await bootstrap();

    await request(app.getHttpServer())
      .patch('/api/v1/me/profile')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        fullName: 'Deletion Test Tourist',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/me/emergency-contacts')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        name: 'Deletion Contact',
        phoneNumber: '+919123456789',
      })
      .expect(201);

    const applicationUsers =
      await dataSource.query<
        Array<{ id: string }>
      >(
        `
          SELECT id
          FROM users
          WHERE auth_user_id = $1
        `,
        [authUserId],
      );

    const touristUserId =
      applicationUsers[0].id;

    const coverageRegionId =
      '66666666-6666-4666-8666-666666666667';

    const riskZoneId =
      '66666666-6666-4666-8666-666666666668';

    await dataSource.query(
      `
        INSERT INTO coverage_regions (
          id,
          name,
          coverage_type,
          geometry,
          is_active
        )
        VALUES (
          $1,
          'Deletion Test Coverage',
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
          category,
          severity,
          geometry,
          warning_distance_m,
          is_synthetic,
          is_active
        )
        VALUES (
          $1,
          $2,
          'Deletion Test Zone',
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
          true,
          true
        )
      `,
      [
        riskZoneId,
        coverageRegionId,
      ],
    );

    await dataSource.query(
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
            ST_MakePoint(88.625, 27.325),
            4326
          ),
          10,
          now(),
          now(),
          'BROWSER_GEOLOCATION'
        )
      `,
      [touristUserId],
    );

    await dataSource.query(
      `
        INSERT INTO tourist_zone_states (
          tourist_user_id,
          risk_zone_id,
          state,
          last_transition_at
        )
        VALUES (
          $1,
          $2,
          'INSIDE',
          now()
        )
      `,
      [
        touristUserId,
        riskZoneId,
      ],
    );

    await dataSource.query(
      `
        INSERT INTO geofence_events (
          tourist_user_id,
          risk_zone_id,
          event_type,
          from_state,
          to_state
        )
        VALUES (
          $1,
          $2,
          'ENTERED',
          'OUTSIDE',
          'INSIDE'
        )
      `,
      [
        touristUserId,
        riskZoneId,
      ],
    );

    await requestDeletion(204);

    expect(deleteAuthUser).toHaveBeenCalledTimes(1);
    expect(deleteAuthUser).toHaveBeenCalledWith(authUserId);

    const users = await dataSource.query<
      Array<{
        status: UserStatus;
        has_deleted_at: boolean;
      }>
    >(
      `
        SELECT
          status,
          deleted_at IS NOT NULL AS has_deleted_at
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(users).toEqual([
      {
        status: UserStatus.DELETED,
        has_deleted_at: true,
      },
    ]);

    const piiCounts = await dataSource.query<
      Array<{
        profiles_count: number;
        contacts_count: number;
        current_locations_count: number;
        zone_states_count: number;
        geofence_events_count: number;
      }>
    >(`
      SELECT
        (
          SELECT count(*)::int
          FROM tourist_profiles
        ) AS profiles_count,
        (
          SELECT count(*)::int
          FROM emergency_contacts
        ) AS contacts_count,
        (
          SELECT count(*)::int
          FROM current_locations
        ) AS current_locations_count,
        (
          SELECT count(*)::int
          FROM tourist_zone_states
        ) AS zone_states_count,
        (
          SELECT count(*)::int
          FROM geofence_events
        ) AS geofence_events_count
    `);

    expect(piiCounts).toEqual([
      {
        profiles_count: 0,
        contacts_count: 0,
        current_locations_count: 0,
        zone_states_count: 0,
        geofence_events_count: 0,
      },
    ]);

    const requests = await dataSource.query<
      Array<{
        status: AccountDeletionStatus;
        failure_code: string | null;
        has_completed_at: boolean;
      }>
    >(
      `
        SELECT
          status,
          failure_code,
          completed_at IS NOT NULL
            AS has_completed_at
        FROM account_deletion_requests
      `,
    );

    expect(requests).toEqual([
      {
        status: AccountDeletionStatus.COMPLETED,
        failure_code: null,
        has_completed_at: true,
      },
    ]);

    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(403);

    await requestDeletion(204);

    expect(deleteAuthUser).toHaveBeenCalledTimes(1);
  });

  it('restores ACTIVE when provider administration is definitely not configured', async () => {
    await bootstrap();

    deleteAuthUser.mockRejectedValueOnce(
      new AuthProviderError(AuthProviderErrorCode.ADMIN_NOT_CONFIGURED),
    );

    await requestDeletion(503);

    const users = await dataSource.query<Array<{ status: UserStatus }>>(
      `
        SELECT status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(users).toEqual([
      {
        status: UserStatus.ACTIVE,
      },
    ]);

    const requests = await dataSource.query<
      Array<{
        status: AccountDeletionStatus;
        failure_code: string | null;
      }>
    >(
      `
        SELECT
          status,
          failure_code
        FROM account_deletion_requests
      `,
    );

    expect(requests).toEqual([
      {
        status: AccountDeletionStatus.FAILED,
        failure_code: 'AUTH_ADMIN_NOT_CONFIGURED',
      },
    ]);

    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200);
  });

  it('fails closed on an ambiguous provider failure and permits a later deletion retry', async () => {
    await bootstrap();

    deleteAuthUser.mockRejectedValueOnce(
      new AuthProviderError(AuthProviderErrorCode.ADMIN_OPERATION_FAILED),
    );

    await requestDeletion(503);

    const pendingUsers = await dataSource.query<Array<{ status: UserStatus }>>(
      `
          SELECT status
          FROM users
          WHERE auth_user_id = $1
        `,
      [authUserId],
    );

    expect(pendingUsers).toEqual([
      {
        status: UserStatus.DELETION_PENDING,
      },
    ]);

    const failedRequests = await dataSource.query<
      Array<{
        status: AccountDeletionStatus;
        failure_code: string | null;
      }>
    >(
      `
          SELECT
            status,
            failure_code
          FROM account_deletion_requests
        `,
    );

    expect(failedRequests).toEqual([
      {
        status: AccountDeletionStatus.FAILED,
        failure_code: 'AUTH_DELETE_FAILED',
      },
    ]);

    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(403);

    deleteAuthUser.mockResolvedValueOnce(undefined);

    await requestDeletion(204);

    const completedUsers = await dataSource.query<
      Array<{ status: UserStatus }>
    >(
      `
          SELECT status
          FROM users
          WHERE auth_user_id = $1
        `,
      [authUserId],
    );

    expect(completedUsers).toEqual([
      {
        status: UserStatus.DELETED,
      },
    ]);
  });

  it('fails closed when a pending account has no persisted deletion request', async () => {
    await bootstrap();

    await dataSource.query(
      `
        UPDATE users
        SET
          status = $2,
          deleted_at = NULL
        WHERE auth_user_id = $1
      `,
      [authUserId, UserStatus.DELETION_PENDING],
    );

    identity = {
      ...identity,
      authenticationMethods: [
        {
          method: 'password',
          timestamp: Math.floor(Date.now() / 1000) - 3600,
        },
      ],
    };

    await requestDeletion(409);

    expect(deleteAuthUser).not.toHaveBeenCalled();

    const users = await dataSource.query<Array<{ status: UserStatus }>>(
      `
        SELECT status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(users).toEqual([
      {
        status: UserStatus.DELETION_PENDING,
      },
    ]);
  });

  it('rejects another deletion attempt while a PROCESSING request is still fresh', async () => {
    await bootstrap();

    await dataSource.query(
      `
        UPDATE users
        SET
          status = $2,
          deleted_at = NULL
        WHERE auth_user_id = $1
      `,
      [authUserId, UserStatus.DELETION_PENDING],
    );

    await dataSource.query(
      `
        INSERT INTO account_deletion_requests (
          user_id,
          status,
          requested_at,
          updated_at
        )
        SELECT
          id,
          $2,
          now(),
          now()
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId, AccountDeletionStatus.PROCESSING],
    );

    identity = {
      ...identity,
      authenticationMethods: [
        {
          method: 'password',
          timestamp: Math.floor(Date.now() / 1000) - 3600,
        },
      ],
    };

    await requestDeletion(409);

    expect(deleteAuthUser).not.toHaveBeenCalled();

    const requests = await dataSource.query<
      Array<{ status: AccountDeletionStatus }>
    >(
      `
        SELECT status
        FROM account_deletion_requests
      `,
    );

    expect(requests).toEqual([
      {
        status: AccountDeletionStatus.PROCESSING,
      },
    ]);
  });

  it('recovers a stale PROCESSING deletion and preserves its original request timestamp', async () => {
    await bootstrap();

    const originalRequestedAt = '2026-09-01T00:00:00.000Z';

    await dataSource.query(
      `
        UPDATE users
        SET
          status = $2,
          deleted_at = NULL
        WHERE auth_user_id = $1
      `,
      [authUserId, UserStatus.DELETION_PENDING],
    );

    await dataSource.query(
      `
        INSERT INTO account_deletion_requests (
          user_id,
          status,
          requested_at,
          updated_at
        )
        SELECT
          id,
          $2,
          $3::timestamptz,
          now() - interval '10 minutes'
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId, AccountDeletionStatus.PROCESSING, originalRequestedAt],
    );

    identity = {
      ...identity,
      authenticationMethods: [
        {
          method: 'password',
          timestamp: Math.floor(Date.now() / 1000) - 3600,
        },
      ],
    };

    await requestDeletion(204);

    expect(deleteAuthUser).toHaveBeenCalledTimes(1);
    expect(deleteAuthUser).toHaveBeenCalledWith(authUserId);

    const users = await dataSource.query<Array<{ status: UserStatus }>>(
      `
        SELECT status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(users).toEqual([
      {
        status: UserStatus.DELETED,
      },
    ]);

    const requests = await dataSource.query<
      Array<{
        status: AccountDeletionStatus;
        requested_at_preserved: boolean;
      }>
    >(
      `
        SELECT
          deletion.status,
          deletion.requested_at =
            $2::timestamptz
            AS requested_at_preserved
        FROM account_deletion_requests deletion
        INNER JOIN users app_user
          ON app_user.id = deletion.user_id
        WHERE app_user.auth_user_id = $1
      `,
      [authUserId, originalRequestedAt],
    );

    expect(requests).toEqual([
      {
        status: AccountDeletionStatus.COMPLETED,
        requested_at_preserved: true,
      },
    ]);
  });

  it('retries local finalization without repeating a provider deletion that already succeeded', async () => {
    await bootstrap();

    await dataSource.query(
      `
        UPDATE users
        SET
          status = $2,
          deleted_at = NULL
        WHERE auth_user_id = $1
      `,
      [authUserId, UserStatus.DELETION_PENDING],
    );

    await dataSource.query(
      `
        INSERT INTO account_deletion_requests (
          user_id,
          status,
          failure_code
        )
        SELECT
          id,
          $2,
          $3
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId, AccountDeletionStatus.FAILED, 'APP_FINALIZATION_FAILED'],
    );

    identity = {
      ...identity,
      authenticationMethods: [
        {
          method: 'password',
          timestamp: Math.floor(Date.now() / 1000) - 3600,
        },
      ],
    };

    await requestDeletion(204);

    expect(deleteAuthUser).not.toHaveBeenCalled();

    const users = await dataSource.query<Array<{ status: UserStatus }>>(
      `
        SELECT status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(users).toEqual([
      {
        status: UserStatus.DELETED,
      },
    ]);

    const requests = await dataSource.query<
      Array<{
        status: AccountDeletionStatus;
        failure_code: string | null;
        has_completed_at: boolean;
      }>
    >(
      `
        SELECT
          status,
          failure_code,
          completed_at IS NOT NULL
            AS has_completed_at
        FROM account_deletion_requests
      `,
    );

    expect(requests).toEqual([
      {
        status: AccountDeletionStatus.COMPLETED,
        failure_code: null,
        has_completed_at: true,
      },
    ]);
  });

  it('does not permit privileged application accounts to use tourist self-service deletion', async () => {
    await dataSource.query(
      `
        INSERT INTO users (
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3)
      `,
      [authUserId, UserRole.SOC_OPERATOR, UserStatus.ACTIVE],
    );

    await requestDeletion(403);

    expect(deleteAuthUser).not.toHaveBeenCalled();

    const rows = await dataSource.query<
      Array<{
        role: UserRole;
        status: UserStatus;
      }>
    >(
      `
        SELECT
          role,
          status
        FROM users
        WHERE auth_user_id = $1
      `,
      [authUserId],
    );

    expect(rows).toEqual([
      {
        role: UserRole.SOC_OPERATOR,
        status: UserStatus.ACTIVE,
      },
    ]);
  });

  it('preserves an unresolved SOS when the Tourist account is deleted',
    async () => {
      await bootstrap();

      const users =
        await dataSource.query<
          Array<{ id: string }>
        >(
          `
            SELECT id
            FROM users
            WHERE auth_user_id = $1
          `,
          [authUserId],
        );

      expect(users).toHaveLength(1);

      const touristUserId =
        users[0].id;

      const clientRequestId =
        '84000000-0000-4000-8000-000000000001';

      const created =
        await dataSource.query<
          Array<{
            id: string;
          }>
        >(
          `
            INSERT INTO incidents (
              tourist_user_id,
              client_request_id,
              incident_type,
              status
            )
            VALUES (
              $1,
              $2,
              'SOS',
              'REPORTED'
            )
            RETURNING id
          `,
          [
            touristUserId,
            clientRequestId,
          ],
        );

      expect(created).toHaveLength(1);

      const incidentId =
        created[0].id;

      await requestDeletion(204);

      expect(
        deleteAuthUser,
      ).toHaveBeenCalledTimes(1);

      expect(
        deleteAuthUser,
      ).toHaveBeenCalledWith(
        authUserId,
      );

      const deletedUsers =
        await dataSource.query<
          Array<{
            status: UserStatus;
            hasDeletedAt: boolean;
          }>
        >(
          `
            SELECT
              status,
              deleted_at IS NOT NULL
                AS "hasDeletedAt"
            FROM users
            WHERE id = $1
          `,
          [touristUserId],
        );

      expect(deletedUsers).toEqual([
        {
          status:
            UserStatus.DELETED,
          hasDeletedAt: true,
        },
      ]);

      const incidents =
        await dataSource.query<
          Array<{
            id: string;
            touristUserId: string;
            clientRequestId: string;
            incidentType: string;
            status: string;
          }>
        >(
          `
            SELECT
              id,
              tourist_user_id
                AS "touristUserId",
              client_request_id
                AS "clientRequestId",
              incident_type
                AS "incidentType",
              status
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(incidents).toEqual([
        {
          id: incidentId,
          touristUserId,
          clientRequestId,
          incidentType: 'SOS',
          status: 'REPORTED',
        },
      ]);

      const sensitiveCounts =
        await dataSource.query<
          Array<{
            profilesCount: number;
            contactsCount: number;
            currentLocationsCount: number;
            zoneStatesCount: number;
            geofenceEventsCount: number;
          }>
        >(`
          SELECT
            (
              SELECT count(*)::int
              FROM tourist_profiles
            ) AS "profilesCount",
            (
              SELECT count(*)::int
              FROM emergency_contacts
            ) AS "contactsCount",
            (
              SELECT count(*)::int
              FROM current_locations
            ) AS "currentLocationsCount",
            (
              SELECT count(*)::int
              FROM tourist_zone_states
            ) AS "zoneStatesCount",
            (
              SELECT count(*)::int
              FROM geofence_events
            ) AS "geofenceEventsCount"
        `);

      expect(sensitiveCounts)
        .toEqual([
          {
            profilesCount: 0,
            contactsCount: 0,
            currentLocationsCount: 0,
            zoneStatesCount: 0,
            geofenceEventsCount: 0,
          },
        ]);

      await request(
        app.getHttpServer(),
      )
        .get('/api/v1/incidents/me')
        .set(
          'Authorization',
          `Bearer ${validToken}`,
        )
        .expect(403);
    },
  );

});
