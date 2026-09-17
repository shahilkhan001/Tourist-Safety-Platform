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
import {
  AUTH_PROVIDER,
} from '../src/auth/auth.constants';
import { configureApplication } from '../src/configure-app';
import {
  IncidentDeliveryPublisher,
  type IncidentCreatedDelivery,
} from '../src/incidents/incident-delivery.publisher';

const touristAUserId =
  '81000000-0000-4000-8000-000000000001';

const touristAAuthUserId =
  '81000000-0000-4000-8000-000000000002';

const touristBUserId =
  '81000000-0000-4000-8000-000000000003';

const touristBAuthUserId =
  '81000000-0000-4000-8000-000000000004';

const operatorUserId =
  '81000000-0000-4000-8000-000000000005';

const operatorAuthUserId =
  '81000000-0000-4000-8000-000000000006';

const touristAToken =
  'valid-stage7-tourist-a-token';

const touristBToken =
  'valid-stage7-tourist-b-token';

const operatorToken =
  'valid-stage7-operator-token';

const requestIdA =
  '82000000-0000-4000-8000-000000000001';

const requestIdB =
  '82000000-0000-4000-8000-000000000002';

interface IncidentStatusEventRow {
  actorUserId: string;
  previousStatus: string | null;
  newStatus: string;
  note: string | null;
  createdAt: Date;
}

describe('Core SOS API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const identities = new Map<
    string,
    VerifiedAuthIdentity
  >([
    [
      touristAToken,
      {
        authUserId:
          touristAAuthUserId,
        email:
          'stage7-tourist-a@example.com',
        authenticationMethods: [],
      },
    ],
    [
      touristBToken,
      {
        authUserId:
          touristBAuthUserId,
        email:
          'stage7-tourist-b@example.com',
        authenticationMethods: [],
      },
    ],
    [
      operatorToken,
      {
        authUserId:
          operatorAuthUserId,
        email:
          'stage7-operator@example.com',
        authenticationMethods: [],
      },
    ],
  ]);

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        const identity =
          identities.get(accessToken);

        if (!identity) {
          throw new Error(
            'Unexpected token in Stage 7 SOS test.',
          );
        }

        return identity;
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  const publishIncidentCreated =
    jest.fn(
      async (
        _delivery:
          IncidentCreatedDelivery,
      ): Promise<void> => {},
    );

  const publishIncidentLifecycleChanged =
    jest.fn(
      async (): Promise<void> => {},
    );

  const deliveryPublisher:
    IncidentDeliveryPublisher = {
      publishIncidentCreated,
      publishIncidentLifecycleChanged,
      publishIncidentMessageCreated:
        jest.fn(
          async (): Promise<void> => {},
        ),
      publishIncidentPriorityChanged:
        jest.fn(
          async (): Promise<void> => {},
        ),
      publishIncidentAssignmentChanged:
        jest.fn(
          async (): Promise<void> => {},
        ),
    };

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(
          AUTH_PROVIDER,
        )
        .useValue(authProvider)
        .overrideProvider(
          IncidentDeliveryPublisher,
        )
        .useValue(deliveryPublisher)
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
        incident_status_events,
        incidents,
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

    publishIncidentCreated.mockReset();
    publishIncidentCreated
      .mockResolvedValue(undefined);

    publishIncidentLifecycleChanged
      .mockReset();
    publishIncidentLifecycleChanged
      .mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await app.close();
  });

  async function insertApplicationUser(
    id: string,
    authUserId: string,
    role: UserRole =
      UserRole.TOURIST,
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
        id,
        authUserId,
        role,
        UserStatus.ACTIVE,
      ],
    );
  }

  async function insertCurrentLocation(
    touristUserId: string,
    latitude: number,
    longitude: number,
    accuracyM: number,
    capturedAt: Date,
  ): Promise<void> {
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
            ST_MakePoint($2, $3),
            4326
          ),
          $4,
          $5,
          now(),
          'BROWSER_GEOLOCATION'
        )
      `,
      [
        touristUserId,
        longitude,
        latitude,
        accuracyM,
        capturedAt,
      ],
    );
  }

  function submitSos(
    token: string,
    body: unknown,
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/sos')
      .set(
        'Authorization',
        `Bearer ${token}`,
      )
      .send(body);
  }

  function submittedLocation(
    latitude = 27.325,
    longitude = 88.625,
  ) {
    return {
      latitude,
      longitude,
      accuracyM: 9.5,
      capturedAt:
        new Date(
          Date.now() - 60_000,
        ).toISOString(),
    };
  }

  async function getIncidentStatusEvents(
    incidentId: string,
  ): Promise<IncidentStatusEventRow[]> {
    return dataSource.query<
      IncidentStatusEventRow[]
    >(
      `
        SELECT
          actor_user_id AS "actorUserId",
          previous_status AS "previousStatus",
          new_status AS "newStatus",
          note,
          created_at AS "createdAt"
        FROM incident_status_events
        WHERE incident_id = $1
        ORDER BY created_at ASC, id ASC
      `,
      [incidentId],
    );
  }

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/sos')
      .send({
        clientRequestId:
          requestIdA,
      })
      .expect(401);
  });

  it('allows only Tourist accounts to create SOS incidents',
    async () => {
      await insertApplicationUser(
        operatorUserId,
        operatorAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      await submitSos(
        operatorToken,
        {
          clientRequestId:
            requestIdA,
        },
      ).expect(403);

      const rows =
        await dataSource.query<
          Array<{ count: number }>
        >(`
          SELECT count(*)::int AS count
          FROM incidents
        `);

      expect(rows[0].count).toBe(0);
    },
  );

  it('rejects malformed and unexpected request data',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await submitSos(
        touristAToken,
        {
          clientRequestId:
            'not-a-uuid',
        },
      ).expect(400);

      await submitSos(
        touristAToken,
        {
          clientRequestId:
            requestIdA,
          unexpected: true,
        },
      ).expect(400);

      await submitSos(
        touristAToken,
        {
          clientRequestId:
            requestIdA,
          location: {
            ...submittedLocation(),
            latitude: 91,
          },
        },
      ).expect(400);

      const rows =
        await dataSource.query<
          Array<{ count: number }>
        >(`
          SELECT count(*)::int AS count
          FROM incidents
        `);

      expect(rows[0].count).toBe(0);
    },
  );

  it('creates an SOS even when no location is available',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      const response =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
          },
        ).expect(200);

      expect(response.body).toMatchObject({
        created: true,
        incident: {
          clientRequestId:
            requestIdA,
          incidentType: 'SOS',
          status: 'REPORTED',
          location: null,
          acknowledgement: null,
        },
      });

      expect(
        response.body.incident.id,
      ).toEqual(expect.any(String));

      const rows =
        await dataSource.query<
          Array<{
            status: string;
            location: unknown;
            locationSource:
              string | null;
          }>
        >(
          `
            SELECT
              status,
              location,
              location_source
                AS "locationSource"
            FROM incidents
            WHERE tourist_user_id = $1
          `,
          [touristAUserId],
        );

      expect(rows).toEqual([
        {
          status: 'REPORTED',
          location: null,
          locationSource: null,
        },
      ]);

      const statusEvents =
        await getIncidentStatusEvents(
          response.body.incident.id,
        );

      expect(statusEvents).toHaveLength(1);

      expect(statusEvents[0]).toMatchObject({
        actorUserId: touristAUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
      });

      expect(
        statusEvents[0].createdAt.toISOString(),
      ).toBe(
        response.body.incident.createdAt,
      );
    },
  );

  it('uses submitted location ahead of CurrentLocation and preserves it as an incident snapshot',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertCurrentLocation(
        touristAUserId,
        27.14,
        83.56,
        40,
        new Date(
          Date.now() - 120_000,
        ),
      );

      const location =
        submittedLocation(
          27.325,
          88.625,
        );

      const response =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
            location,
          },
        ).expect(200);

      expect(
        response.body.incident.location,
      ).toMatchObject({
        latitude: 27.325,
        longitude: 88.625,
        accuracyM: 9.5,
        capturedAt:
          location.capturedAt,
        source:
          'SOS_SUBMISSION',
      });

      await dataSource.query(
        `
          UPDATE current_locations
          SET
            geometry = ST_SetSRID(
              ST_MakePoint(
                77.2090,
                28.6139
              ),
              4326
            ),
            accuracy_m = 100,
            captured_at = now()
          WHERE tourist_user_id = $1
        `,
        [touristAUserId],
      );

      const rows =
        await dataSource.query<
          Array<{
            latitude:
              number | string;
            longitude:
              number | string;
            source: string;
          }>
        >(
          `
            SELECT
              ST_Y(location)
                AS latitude,
              ST_X(location)
                AS longitude,
              location_source
                AS source
            FROM incidents
            WHERE tourist_user_id = $1
          `,
          [touristAUserId],
        );

      expect(rows).toHaveLength(1);

      expect(
        Number(rows[0].latitude),
      ).toBeCloseTo(27.325);

      expect(
        Number(rows[0].longitude),
      ).toBeCloseTo(88.625);

      expect(rows[0].source)
        .toBe('SOS_SUBMISSION');
    },
  );

  it('falls back to the latest CurrentLocation when the SOS has no submitted location',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      const capturedAt =
        new Date(
          Date.now() - 90_000,
        );

      await insertCurrentLocation(
        touristAUserId,
        27.15194,
        83.56147,
        22.5,
        capturedAt,
      );

      const response =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
          },
        ).expect(200);

      expect(
        response.body.incident.location,
      ).toMatchObject({
        latitude: 27.15194,
        longitude: 83.56147,
        accuracyM: 22.5,
        capturedAt:
          capturedAt.toISOString(),
        source:
          'CURRENT_LOCATION',
      });
    },
  );

  it('rejects a submitted location too far in the future without creating an incident',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await submitSos(
        touristAToken,
        {
          clientRequestId:
            requestIdA,
          location: {
            latitude: 27.325,
            longitude: 88.625,
            accuracyM: 10,
            capturedAt:
              new Date(
                Date.now() +
                  10 * 60 * 1000,
              ).toISOString(),
          },
        },
      ).expect(400);

      const rows =
        await dataSource.query<
          Array<{ count: number }>
        >(`
          SELECT count(*)::int AS count
          FROM incidents
        `);

      expect(rows[0].count).toBe(0);

      expect(
        publishIncidentCreated,
      ).not.toHaveBeenCalled();
    },
  );

  it('returns the original incident for a repeated client request ID without duplicating the SOS',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      const first =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
            location:
              submittedLocation(
                27.325,
                88.625,
              ),
          },
        ).expect(200);

      const second =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
            location:
              submittedLocation(
                28.6139,
                77.2090,
              ),
          },
        ).expect(200);

      expect(first.body.created)
        .toBe(true);

      expect(second.body.created)
        .toBe(false);

      expect(
        second.body.incident.id,
      ).toBe(
        first.body.incident.id,
      );

      expect(
        second.body.incident.location,
      ).toMatchObject({
        latitude: 27.325,
        longitude: 88.625,
        source:
          'SOS_SUBMISSION',
      });

      const rows =
        await dataSource.query<
          Array<{ count: number }>
        >(
          `
            SELECT count(*)::int AS count
            FROM incidents
            WHERE tourist_user_id = $1
              AND client_request_id = $2
          `,
          [
            touristAUserId,
            requestIdA,
          ],
        );

      expect(rows[0].count).toBe(1);

      expect(
        publishIncidentCreated,
      ).toHaveBeenCalledTimes(1);

      const statusEvents =
        await getIncidentStatusEvents(
          first.body.incident.id,
        );

      expect(statusEvents).toHaveLength(1);

      expect(statusEvents[0]).toMatchObject({
        actorUserId: touristAUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
      });
    },
  );

  it('serializes concurrent retries so the same client request ID creates only one incident',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      const body = {
        clientRequestId:
          requestIdA,
        location:
          submittedLocation(),
      };

      const [first, second] =
        await Promise.all([
          submitSos(
            touristAToken,
            body,
          ).expect(200),
          submitSos(
            touristAToken,
            body,
          ).expect(200),
        ]);

      expect(
        [
          first.body.created,
          second.body.created,
        ].sort(),
      ).toEqual(
        [false, true].sort(),
      );

      expect(
        first.body.incident.id,
      ).toBe(
        second.body.incident.id,
      );

      const rows =
        await dataSource.query<
          Array<{ count: number }>
        >(
          `
            SELECT count(*)::int AS count
            FROM incidents
            WHERE tourist_user_id = $1
              AND client_request_id = $2
          `,
          [
            touristAUserId,
            requestIdA,
          ],
        );

      expect(rows[0].count).toBe(1);

      expect(
        publishIncidentCreated,
      ).toHaveBeenCalledTimes(1);

      const statusEvents =
        await getIncidentStatusEvents(
          first.body.incident.id,
        );

      expect(statusEvents).toHaveLength(1);

      expect(statusEvents[0]).toMatchObject({
        actorUserId: touristAUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
      });
    },
  );

  it('allows the same client request ID for different Tourists',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertApplicationUser(
        touristBUserId,
        touristBAuthUserId,
      );

      const first =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdB,
          },
        ).expect(200);

      const second =
        await submitSos(
          touristBToken,
          {
            clientRequestId:
              requestIdB,
          },
        ).expect(200);

      expect(first.body.created)
        .toBe(true);

      expect(second.body.created)
        .toBe(true);

      expect(
        first.body.incident.id,
      ).not.toBe(
        second.body.incident.id,
      );

      const rows =
        await dataSource.query<
          Array<{ count: number }>
        >(
          `
            SELECT count(*)::int AS count
            FROM incidents
            WHERE client_request_id = $1
          `,
          [requestIdB],
        );

      expect(rows[0].count).toBe(2);
    },
  );

  it('preserves the persisted SOS when post-commit delivery fails',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      publishIncidentCreated
        .mockRejectedValueOnce(
          new Error(
            'Synthetic Stage 7 delivery failure.',
          ),
        );

      const response =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
            location:
              submittedLocation(),
          },
        ).expect(200);

      expect(response.body).toMatchObject({
        created: true,
        incident: {
          clientRequestId:
            requestIdA,
          status: 'REPORTED',
        },
      });

      expect(
        publishIncidentCreated,
      ).toHaveBeenCalledTimes(1);

      const rows =
        await dataSource.query<
          Array<{
            id: string;
            status: string;
          }>
        >(
          `
            SELECT
              id,
              status
            FROM incidents
            WHERE tourist_user_id = $1
              AND client_request_id = $2
          `,
          [
            touristAUserId,
            requestIdA,
          ],
        );

      expect(rows).toHaveLength(1);

      expect(rows[0]).toMatchObject({
        id: response.body.incident.id,
        status: 'REPORTED',
      });
    },
  );

  it('returns only the authenticated Tourist own incidents',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertApplicationUser(
        touristBUserId,
        touristBAuthUserId,
      );

      await submitSos(
        touristAToken,
        {
          clientRequestId:
            requestIdA,
        },
      ).expect(200);

      await submitSos(
        touristBToken,
        {
          clientRequestId:
            requestIdB,
        },
      ).expect(200);

      const response =
        await request(
          app.getHttpServer(),
        )
          .get(
            '/api/v1/incidents/me',
          )
          .set(
            'Authorization',
            `Bearer ${touristAToken}`,
          )
          .expect(200);

      expect(response.body)
        .toHaveLength(1);

      expect(response.body[0])
        .toMatchObject({
          clientRequestId:
            requestIdA,
          incidentType: 'SOS',
          status: 'REPORTED',
        });

      expect(
        response.body[0]
          .touristUserId,
      ).toBeUndefined();
    },
  );

  it('restricts the SOC queue to SOC roles and orders reported incidents ahead of acknowledged incidents',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertApplicationUser(
        operatorUserId,
        operatorAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      const first =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
          },
        ).expect(200);

      await submitSos(
        touristAToken,
        {
          clientRequestId:
            requestIdB,
        },
      ).expect(200);

      await request(
        app.getHttpServer(),
      )
        .get(
          '/api/v1/soc/incidents',
        )
        .set(
          'Authorization',
          `Bearer ${touristAToken}`,
        )
        .expect(403);

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/soc/incidents/${first.body.incident.id}/acknowledge`,
        )
        .set(
          'Authorization',
          `Bearer ${operatorToken}`,
        )
        .expect(201);

      const queue =
        await request(
          app.getHttpServer(),
        )
          .get(
            '/api/v1/soc/incidents',
          )
          .set(
            'Authorization',
            `Bearer ${operatorToken}`,
          )
          .expect(200);

      expect(queue.body)
        .toHaveLength(2);

      expect(queue.body[0])
        .toMatchObject({
          touristUserId:
            touristAUserId,
          clientRequestId:
            requestIdB,
          status:
            'REPORTED',
        });

      expect(queue.body[1])
        .toMatchObject({
          touristUserId:
            touristAUserId,
          clientRequestId:
            requestIdA,
          status:
            'ACKNOWLEDGED',
        });
    },
  );

  it('allows an SOC operator to acknowledge an SOS and records one audit entry',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertApplicationUser(
        operatorUserId,
        operatorAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      const created =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
            location:
              submittedLocation(),
          },
        ).expect(200);

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/soc/incidents/${created.body.incident.id}/acknowledge`,
        )
        .set(
          'Authorization',
          `Bearer ${touristAToken}`,
        )
        .expect(403);

      const response =
        await request(
          app.getHttpServer(),
        )
          .post(
            `/api/v1/soc/incidents/${created.body.incident.id}/acknowledge`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorToken}`,
          )
          .expect(201);

      expect(response.body)
        .toMatchObject({
          changed: true,
          incident: {
            id:
              created.body.incident.id,
            touristUserId:
              touristAUserId,
            clientRequestId:
              requestIdA,
            status:
              'ACKNOWLEDGED',
            acknowledgement: {
              acknowledgedByUserId:
                operatorUserId,
            },
          },
        });

      expect(
        response.body.incident
          .acknowledgement
          .acknowledgedAt,
      ).toEqual(expect.any(String));

      const incidentRows =
        await dataSource.query<
          Array<{
            status: string;
            acknowledgedByUserId:
              string | null;
            acknowledgedAt:
              Date | null;
          }>
        >(
          `
            SELECT
              status,
              acknowledged_by_user_id
                AS "acknowledgedByUserId",
              acknowledged_at
                AS "acknowledgedAt"
            FROM incidents
            WHERE id = $1
          `,
          [
            created.body.incident.id,
          ],
        );

      expect(incidentRows)
        .toHaveLength(1);

      expect(incidentRows[0])
        .toMatchObject({
          status:
            'ACKNOWLEDGED',
          acknowledgedByUserId:
            operatorUserId,
        });

      expect(
        incidentRows[0]
          .acknowledgedAt,
      ).toBeInstanceOf(Date);

      const statusEvents =
        await getIncidentStatusEvents(
          created.body.incident.id,
        );

      expect(statusEvents).toHaveLength(2);

      expect(statusEvents[0]).toMatchObject({
        actorUserId: touristAUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
      });

      expect(
        statusEvents[0].createdAt.toISOString(),
      ).toBe(
        created.body.incident.createdAt,
      );

      expect(statusEvents[1]).toMatchObject({
        actorUserId: operatorUserId,
        previousStatus: 'REPORTED',
        newStatus: 'ACKNOWLEDGED',
        note: null,
      });

      expect(
        statusEvents[1].createdAt.toISOString(),
      ).toBe(
        response.body.incident
          .acknowledgement
          .acknowledgedAt,
      );

      const auditRows =
        await dataSource.query<
          Array<{
            actorUserId: string;
            action: string;
            resourceType: string;
            resourceId: string;
            metadata:
              Record<string, unknown>;
          }>
        >(
          `
            SELECT
              actor_user_id
                AS "actorUserId",
              action,
              resource_type
                AS "resourceType",
              resource_id
                AS "resourceId",
              metadata
            FROM audit_logs
            WHERE resource_type = 'INCIDENT'
              AND resource_id = $1
          `,
          [
            created.body.incident.id,
          ],
        );

      expect(auditRows)
        .toEqual([
          {
            actorUserId:
              operatorUserId,
            action:
              'INCIDENT_ACKNOWLEDGED',
            resourceType:
              'INCIDENT',
            resourceId:
              created.body.incident.id,
            metadata: {
              incidentType:
                'SOS',
              fromStatus:
                'REPORTED',
              toStatus:
                'ACKNOWLEDGED',
            },
          },
        ]);
    },
  );

  it('makes repeated acknowledgement idempotent without duplicating audit history',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertApplicationUser(
        operatorUserId,
        operatorAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      const created =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
          },
        ).expect(200);

      const path =
        `/api/v1/soc/incidents/${created.body.incident.id}/acknowledge`;

      const first =
        await request(
          app.getHttpServer(),
        )
          .post(path)
          .set(
            'Authorization',
            `Bearer ${operatorToken}`,
          )
          .expect(201);

      const second =
        await request(
          app.getHttpServer(),
        )
          .post(path)
          .set(
            'Authorization',
            `Bearer ${operatorToken}`,
          )
          .expect(201);

      expect(first.body.changed)
        .toBe(true);

      expect(second.body.changed)
        .toBe(false);

      expect(
        second.body.incident
          .acknowledgement
          .acknowledgedAt,
      ).toBe(
        first.body.incident
          .acknowledgement
          .acknowledgedAt,
      );

      const auditRows =
        await dataSource.query<
          Array<{
            count: number;
          }>
        >(
          `
            SELECT
              count(*)::int AS count
            FROM audit_logs
            WHERE action =
              'INCIDENT_ACKNOWLEDGED'
              AND resource_id = $1
          `,
          [
            created.body.incident.id,
          ],
        );

      expect(auditRows[0].count)
        .toBe(1);

      const statusEvents =
        await getIncidentStatusEvents(
          created.body.incident.id,
        );

      expect(
        statusEvents.map((event) => ({
          actorUserId: event.actorUserId,
          previousStatus:
            event.previousStatus,
          newStatus: event.newStatus,
        })),
      ).toEqual([
        {
          actorUserId: touristAUserId,
          previousStatus: null,
          newStatus: 'REPORTED',
        },
        {
          actorUserId: operatorUserId,
          previousStatus: 'REPORTED',
          newStatus: 'ACKNOWLEDGED',
        },
      ]);
    },
  );

  it('serializes concurrent acknowledgement so only one operational transition is recorded',
    async () => {
      await insertApplicationUser(
        touristAUserId,
        touristAAuthUserId,
      );

      await insertApplicationUser(
        operatorUserId,
        operatorAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      const created =
        await submitSos(
          touristAToken,
          {
            clientRequestId:
              requestIdA,
          },
        ).expect(200);

      const path =
        `/api/v1/soc/incidents/${created.body.incident.id}/acknowledge`;

      const [first, second] =
        await Promise.all([
          request(
            app.getHttpServer(),
          )
            .post(path)
            .set(
              'Authorization',
              `Bearer ${operatorToken}`,
            )
            .expect(201),

          request(
            app.getHttpServer(),
          )
            .post(path)
            .set(
              'Authorization',
              `Bearer ${operatorToken}`,
            )
            .expect(201),
        ]);

      expect(
        [
          first.body.changed,
          second.body.changed,
        ].sort(),
      ).toEqual(
        [false, true].sort(),
      );

      const auditRows =
        await dataSource.query<
          Array<{ count: number }>
        >(
          `
            SELECT
              count(*)::int AS count
            FROM audit_logs
            WHERE action =
              'INCIDENT_ACKNOWLEDGED'
              AND resource_id = $1
          `,
          [
            created.body.incident.id,
          ],
        );

      expect(auditRows[0].count)
        .toBe(1);

      const statusEvents =
        await getIncidentStatusEvents(
          created.body.incident.id,
        );

      expect(
        statusEvents.filter(
          (event) =>
            event.newStatus ===
            'ACKNOWLEDGED',
        ),
      ).toHaveLength(1);

      expect(
        statusEvents.map((event) => ({
          actorUserId: event.actorUserId,
          previousStatus:
            event.previousStatus,
          newStatus: event.newStatus,
        })),
      ).toEqual([
        {
          actorUserId: touristAUserId,
          previousStatus: null,
          newStatus: 'REPORTED',
        },
        {
          actorUserId: operatorUserId,
          previousStatus: 'REPORTED',
          newStatus: 'ACKNOWLEDGED',
        },
      ]);
    },
  );

  it('returns 404 when an SOC user acknowledges an unknown incident',
    async () => {
      await insertApplicationUser(
        operatorUserId,
        operatorAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      await request(
        app.getHttpServer(),
      )
        .post(
          '/api/v1/soc/incidents/83000000-0000-4000-8000-000000000001/acknowledge',
        )
        .set(
          'Authorization',
          `Bearer ${operatorToken}`,
        )
        .expect(404);
    },
  );

});
