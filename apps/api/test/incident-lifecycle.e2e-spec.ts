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
  type IncidentLifecycleChangedDelivery,
} from '../src/incidents/incident-delivery.publisher';

const touristUserId =
  '84000000-0000-4000-8000-000000000001';
const touristAuthUserId =
  '84000000-0000-4000-8000-000000000002';

const operatorAUserId =
  '84000000-0000-4000-8000-000000000003';
const operatorAAuthUserId =
  '84000000-0000-4000-8000-000000000004';

const operatorBUserId =
  '84000000-0000-4000-8000-000000000005';
const operatorBAuthUserId =
  '84000000-0000-4000-8000-000000000006';

const responderAUserId =
  '84000000-0000-4000-8000-000000000007';
const responderAAuthUserId =
  '84000000-0000-4000-8000-000000000008';

const responderBUserId =
  '84000000-0000-4000-8000-000000000009';
const responderBAuthUserId =
  '84000000-0000-4000-8000-000000000010';

const disabledResponderUserId =
  '84000000-0000-4000-8000-000000000011';
const disabledResponderAuthUserId =
  '84000000-0000-4000-8000-000000000012';

const touristToken =
  'valid-stage8-tourist-token';
const operatorAToken =
  'valid-stage8-operator-a-token';
const operatorBToken =
  'valid-stage8-operator-b-token';

const clientRequestId =
  '85000000-0000-4000-8000-000000000001';

const unknownUserId =
  '84000000-0000-4000-8000-000000000099';

interface StatusEventRow {
  actorUserId: string;
  previousStatus: string | null;
  newStatus: string;
  note: string | null;
  createdAt: Date;
}

interface AuditRow {
  actorUserId: string;
  action: string;
  metadata: Record<string, unknown>;
}

describe('Incident lifecycle API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const identities = new Map<
    string,
    VerifiedAuthIdentity
  >([
    [
      touristToken,
      {
        authUserId:
          touristAuthUserId,
        email:
          'stage8-tourist@example.com',
        authenticationMethods: [],
      },
    ],
    [
      operatorAToken,
      {
        authUserId:
          operatorAAuthUserId,
        email:
          'stage8-operator-a@example.com',
        authenticationMethods: [],
      },
    ],
    [
      operatorBToken,
      {
        authUserId:
          operatorBAuthUserId,
        email:
          'stage8-operator-b@example.com',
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
            'Unexpected token in Stage 8 lifecycle test.',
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
      async (
        _delivery:
          IncidentLifecycleChangedDelivery,
      ): Promise<void> => {},
    );

  const publishIncidentAssignmentChanged =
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
      publishIncidentAssignmentChanged,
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
        responder_assignments,
        responder_profiles,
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

    publishIncidentAssignmentChanged
      .mockReset();
    publishIncidentAssignmentChanged
      .mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await app.close();
  });

  async function insertApplicationUser(
    id: string,
    authUserId: string,
    role: UserRole,
    status: UserStatus =
      UserStatus.ACTIVE,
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
        status,
      ],
    );
  }

  async function provisionTouristAndOperator():
    Promise<void> {
    await insertApplicationUser(
      touristUserId,
      touristAuthUserId,
      UserRole.TOURIST,
    );

    await insertApplicationUser(
      operatorAUserId,
      operatorAAuthUserId,
      UserRole.SOC_OPERATOR,
    );
  }

  async function provisionOperatorB():
    Promise<void> {
    await insertApplicationUser(
      operatorBUserId,
      operatorBAuthUserId,
      UserRole.SOC_OPERATOR,
    );
  }

  async function provisionResponder(
    id = responderAUserId,
    authUserId =
      responderAAuthUserId,
    status: UserStatus =
      UserStatus.ACTIVE,
    displayName: string | null = null,
    teamLabel: string | null = null,
  ): Promise<void> {
    await insertApplicationUser(
      id,
      authUserId,
      UserRole.RESPONDER,
      status,
    );

    await dataSource.query(
      `
        INSERT INTO responder_profiles (
          user_id,
          display_name,
          team_label,
          availability
        )
        VALUES ($1, $2, $3, $4)
      `,
      [
        id,
        displayName,
        teamLabel,
        status === UserStatus.ACTIVE
          ? 'AVAILABLE'
          : 'UNAVAILABLE',
      ],
    );
  }

  async function createSos():
    Promise<string> {
    const response =
      await request(
        app.getHttpServer(),
      )
        .post('/api/v1/sos')
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .send({
          clientRequestId,
        })
        .expect(200);

    return response.body.incident.id;
  }

  function socPost(
    token: string,
    incidentId: string,
    action: string,
    body?: unknown,
  ) {
    const operation =
      request(app.getHttpServer())
        .post(
          `/api/v1/soc/incidents/${incidentId}/${action}`,
        )
        .set(
          'Authorization',
          `Bearer ${token}`,
        );

    if (body !== undefined) {
      return operation.send(body);
    }

    return operation;
  }

  async function acknowledge(
    incidentId: string,
  ) {
    return socPost(
      operatorAToken,
      incidentId,
      'acknowledge',
    ).expect(201);
  }

  async function triage(
    incidentId: string,
    note = 'Operator triage completed.',
  ) {
    return socPost(
      operatorAToken,
      incidentId,
      'triage',
      { note },
    ).expect(201);
  }

  async function closeIncidentForFeedback(
    incidentId: string,
  ): Promise<void> {
    await acknowledge(incidentId);

    await triage(
      incidentId,
      'Feedback lifecycle triage completed.',
    );

    await socPost(
      operatorAToken,
      incidentId,
      'assign',
      {
        responderUserId:
          responderAUserId,
        note:
          'Responder assigned for feedback lifecycle.',
      },
    ).expect(201);

    await socPost(
      operatorAToken,
      incidentId,
      'start-response',
      {
        note:
          'Response started for feedback lifecycle.',
      },
    ).expect(201);

    await socPost(
      operatorAToken,
      incidentId,
      'resolve',
      {
        note:
          'Response resolved for feedback lifecycle.',
      },
    ).expect(201);

    await socPost(
      operatorAToken,
      incidentId,
      'close',
      {
        note:
          'Incident closed for feedback lifecycle.',
      },
    ).expect(201);
  }

  async function getStatusEvents(
    incidentId: string,
  ): Promise<StatusEventRow[]> {
    return dataSource.query<
      StatusEventRow[]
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
        ORDER BY created_at ASC
      `,
      [incidentId],
    );
  }

  async function getAuditRows(
    incidentId: string,
  ): Promise<AuditRow[]> {
    return dataSource.query<
      AuditRow[]
    >(
      `
        SELECT
          actor_user_id AS "actorUserId",
          action,
          metadata
        FROM audit_logs
        WHERE resource_type = 'INCIDENT'
          AND resource_id = $1
        ORDER BY created_at ASC
      `,
      [incidentId],
    );
  }

  it('executes the complete primary lifecycle with authoritative timestamps, timeline, and audit history',
    async () => {
      await provisionTouristAndOperator();
      await provisionResponder();

      const incidentId =
        await createSos();

      const acknowledged =
        await acknowledge(incidentId);

      const triaged =
        await triage(
          incidentId,
          'Manual triage completed.',
        );

      const assigned =
        await socPost(
          operatorAToken,
          incidentId,
          'assign',
          {
            responderUserId:
              responderAUserId,
            note:
              'Responder assigned.',
          },
        ).expect(201);

      const responding =
        await socPost(
          operatorAToken,
          incidentId,
          'start-response',
          {
            note:
              'Response activity started.',
          },
        ).expect(201);

      const resolved =
        await socPost(
          operatorAToken,
          incidentId,
          'resolve',
          {
            note:
              'Immediate incident response completed.',
          },
        ).expect(201);

      const closed =
        await socPost(
          operatorAToken,
          incidentId,
          'close',
          {
            note:
              'Operational review completed.',
          },
        ).expect(201);

      expect(acknowledged.body)
        .toMatchObject({
          changed: true,
          incident: {
            status:
              'ACKNOWLEDGED',
          },
        });

      expect(triaged.body)
        .toMatchObject({
          changed: true,
          incident: {
            status: 'TRIAGED',
          },
        });

      expect(assigned.body)
        .toMatchObject({
          changed: true,
          incident: {
            status: 'ASSIGNED',
            assignment: {
              responderUserId:
                responderAUserId,
            },
          },
        });

      expect(responding.body.incident.status)
        .toBe('RESPONDING');

      expect(resolved.body)
        .toMatchObject({
          changed: true,
          incident: {
            status: 'RESOLVED',
          },
        });

      expect(
        resolved.body.incident.resolvedAt,
      ).toEqual(expect.any(String));

      expect(closed.body)
        .toMatchObject({
          changed: true,
          incident: {
            status: 'CLOSED',
          },
        });

      expect(
        closed.body.incident.closedAt,
      ).toEqual(expect.any(String));

      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenCalledTimes(6);

      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenNthCalledWith(
        1,
        {
          incidentId,
          touristUserId,
          assignedResponderUserId:
            null,
          updatedAt:
            acknowledged.body.incident
              .updatedAt,
        },
      );

      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenNthCalledWith(
        3,
        {
          incidentId,
          touristUserId,
          assignedResponderUserId:
            responderAUserId,
          updatedAt:
            assigned.body.incident
              .updatedAt,
        },
      );

      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenNthCalledWith(
        6,
        {
          incidentId,
          touristUserId,
          assignedResponderUserId:
            responderAUserId,
          updatedAt:
            closed.body.incident
              .updatedAt,
        },
      );

      const incidentRows =
        await dataSource.query<
          Array<{
            status: string;
            acknowledgedAt: Date;
            acknowledgedByUserId: string;
            assignedResponderUserId: string;
            assignedAt: Date;
            resolvedAt: Date;
            closedAt: Date;
          }>
        >(
          `
            SELECT
              status,
              acknowledged_at
                AS "acknowledgedAt",
              acknowledged_by_user_id
                AS "acknowledgedByUserId",
              assigned_responder_user_id
                AS "assignedResponderUserId",
              assigned_at
                AS "assignedAt",
              resolved_at
                AS "resolvedAt",
              closed_at
                AS "closedAt"
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(incidentRows)
        .toHaveLength(1);

      const incident =
        incidentRows[0];

      expect(incident.status)
        .toBe('CLOSED');

      expect(
        incident.acknowledgedByUserId,
      ).toBe(operatorAUserId);

      expect(
        incident.assignedResponderUserId,
      ).toBe(responderAUserId);

      expect(
        incident.assignedAt.getTime(),
      ).toBeGreaterThanOrEqual(
        incident.acknowledgedAt.getTime(),
      );

      expect(
        incident.resolvedAt.getTime(),
      ).toBeGreaterThanOrEqual(
        incident.assignedAt.getTime(),
      );

      expect(
        incident.closedAt.getTime(),
      ).toBeGreaterThanOrEqual(
        incident.resolvedAt.getTime(),
      );

      const events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.map((event) => ({
          previousStatus:
            event.previousStatus,
          newStatus:
            event.newStatus,
          actorUserId:
            event.actorUserId,
          note:
            event.note,
        })),
      ).toEqual([
        {
          previousStatus: null,
          newStatus: 'REPORTED',
          actorUserId:
            touristUserId,
          note: null,
        },
        {
          previousStatus:
            'REPORTED',
          newStatus:
            'ACKNOWLEDGED',
          actorUserId:
            operatorAUserId,
          note: null,
        },
        {
          previousStatus:
            'ACKNOWLEDGED',
          newStatus: 'TRIAGED',
          actorUserId:
            operatorAUserId,
          note:
            'Manual triage completed.',
        },
        {
          previousStatus:
            'TRIAGED',
          newStatus: 'ASSIGNED',
          actorUserId:
            operatorAUserId,
          note:
            'Responder assigned.',
        },
        {
          previousStatus:
            'ASSIGNED',
          newStatus: 'RESPONDING',
          actorUserId:
            operatorAUserId,
          note:
            'Response activity started.',
        },
        {
          previousStatus:
            'RESPONDING',
          newStatus: 'RESOLVED',
          actorUserId:
            operatorAUserId,
          note:
            'Immediate incident response completed.',
        },
        {
          previousStatus:
            'RESOLVED',
          newStatus: 'CLOSED',
          actorUserId:
            operatorAUserId,
          note:
            'Operational review completed.',
        },
      ]);

      expect(
        events[3].createdAt.getTime(),
      ).toBe(
        incident.assignedAt.getTime(),
      );

      expect(
        events[5].createdAt.getTime(),
      ).toBe(
        incident.resolvedAt.getTime(),
      );

      expect(
        events[6].createdAt.getTime(),
      ).toBe(
        incident.closedAt.getTime(),
      );

      const auditRows =
        await getAuditRows(
          incidentId,
        );

      expect(
        auditRows.map(
          (row) => row.action,
        ),
      ).toEqual([
        'INCIDENT_ACKNOWLEDGED',
        'INCIDENT_TRIAGED',
        'INCIDENT_ASSIGNED',
        'INCIDENT_RESPONDING',
        'INCIDENT_RESOLVED',
        'INCIDENT_CLOSED',
      ]);

      for (
        const auditRow
        of auditRows
      ) {
        expect(
          auditRow.actorUserId,
        ).toBe(operatorAUserId);
      }

      expect(
        auditRows[2].metadata,
      ).toMatchObject({
        fromStatus: 'TRIAGED',
        toStatus: 'ASSIGNED',
        responderUserId:
          responderAUserId,
      });
    },
  );

  it('enforces SOC authorization and strict lifecycle request bodies',
    async () => {
      await provisionTouristAndOperator();

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      await socPost(
        touristToken,
        incidentId,
        'triage',
        {
          note: 'Tourist cannot triage.',
        },
      ).expect(403);

      await socPost(
        operatorAToken,
        incidentId,
        'triage',
        {
          note: '   ',
        },
      ).expect(400);

      await socPost(
        operatorAToken,
        incidentId,
        'triage',
        {
          note:
            'Valid note.',
          unexpected: true,
        },
      ).expect(400);

      const rows =
        await dataSource.query<
          Array<{ status: string }>
        >(
          `
            SELECT status
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(rows[0].status)
        .toBe('ACKNOWLEDGED');
    },
  );

  it('rejects skipped and backward lifecycle transitions without corrupting history',
    async () => {
      await provisionTouristAndOperator();

      const incidentId =
        await createSos();

      await socPost(
        operatorAToken,
        incidentId,
        'triage',
        {
          note:
            'Cannot skip acknowledgement.',
        },
      ).expect(409);

      await acknowledge(incidentId);

      await socPost(
        operatorAToken,
        incidentId,
        'start-response',
        {
          note:
            'Cannot skip triage and assignment.',
        },
      ).expect(409);

      await triage(
        incidentId,
        'Triage completed.',
      );

      await socPost(
        operatorAToken,
        incidentId,
        'acknowledge',
      ).expect(409);

      const rows =
        await dataSource.query<
          Array<{ status: string }>
        >(
          `
            SELECT status
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(rows[0].status)
        .toBe('TRIAGED');

      const events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.map(
          (event) =>
            event.newStatus,
        ),
      ).toEqual([
        'REPORTED',
        'ACKNOWLEDGED',
        'TRIAGED',
      ]);
    },
  );

  it('assigns only an ACTIVE RESPONDER and leaves TRIAGED state intact after invalid assignments',
    async () => {
      await provisionTouristAndOperator();

      await provisionResponder(
        disabledResponderUserId,
        disabledResponderAuthUserId,
        UserStatus.DISABLED,
      );

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      await triage(
        incidentId,
        'Ready for assignment.',
      );

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            operatorAUserId,
          note:
            'Invalid role.',
        },
      ).expect(400);

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            unknownUserId,
          note:
            'Unknown responder.',
        },
      ).expect(400);

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            disabledResponderUserId,
          note:
            'Disabled responder.',
        },
      ).expect(400);

      let rows =
        await dataSource.query<
          Array<{
            status: string;
            responderUserId:
              string | null;
          }>
        >(
          `
            SELECT
              status,
              assigned_responder_user_id
                AS "responderUserId"
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(rows[0]).toEqual({
        status: 'TRIAGED',
        responderUserId: null,
      });

      await provisionResponder();

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderAUserId,
          note:
            'Active responder assigned.',
        },
      ).expect(201);

      rows =
        await dataSource.query(
          `
            SELECT
              status,
              assigned_responder_user_id
                AS "responderUserId"
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(rows[0]).toEqual({
        status: 'ASSIGNED',
        responderUserId:
          responderAUserId,
      });
    },
  );

  it('makes exact retries idempotent but rejects changed actor, note, or responder data',
    async () => {
      await provisionTouristAndOperator();
      await provisionOperatorB();
      await provisionResponder();

      await provisionResponder(
        responderBUserId,
        responderBAuthUserId,
      );

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      const firstTriage =
        await socPost(
          operatorAToken,
          incidentId,
          'triage',
          {
            note:
              'Exact triage note.',
          },
        ).expect(201);

      const repeatedTriage =
        await socPost(
          operatorAToken,
          incidentId,
          'triage',
          {
            note:
              'Exact triage note.',
          },
        ).expect(201);

      expect(
        firstTriage.body.changed,
      ).toBe(true);

      expect(
        repeatedTriage.body.changed,
      ).toBe(false);

      /*
       * ACKNOWLEDGE and the first TRIAGE changed
       * persisted state. The exact TRIAGE retry
       * must not produce another delivery.
       */
      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenCalledTimes(2);

      await socPost(
        operatorAToken,
        incidentId,
        'triage',
        {
          note:
            'Changed triage note.',
        },
      ).expect(409);

      await socPost(
        operatorBToken,
        incidentId,
        'triage',
        {
          note:
            'Exact triage note.',
        },
      ).expect(409);

      const firstAssignment =
        await socPost(
          operatorAToken,
          incidentId,
          'assign',
          {
            responderUserId:
              responderAUserId,
            note:
              'Exact assignment note.',
          },
        ).expect(201);

      const repeatedAssignment =
        await socPost(
          operatorAToken,
          incidentId,
          'assign',
          {
            responderUserId:
              responderAUserId,
            note:
              'Exact assignment note.',
          },
        ).expect(201);

      expect(
        firstAssignment.body.changed,
      ).toBe(true);

      expect(
        repeatedAssignment.body.changed,
      ).toBe(false);

      /*
       * The first ASSIGN changed persisted state.
       * Its exact retry must not publish again.
       */
      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenCalledTimes(3);

      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenNthCalledWith(
        3,
        {
          incidentId,
          touristUserId,
          assignedResponderUserId:
            responderAUserId,
          updatedAt:
            firstAssignment.body.incident
              .updatedAt,
        },
      );

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderBUserId,
          note:
            'Exact assignment note.',
        },
      ).expect(409);

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderAUserId,
          note:
            'Changed assignment note.',
        },
      ).expect(409);

      const events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.filter(
          (event) =>
            event.newStatus ===
            'TRIAGED',
        ),
      ).toHaveLength(1);

      expect(
        events.filter(
          (event) =>
            event.newStatus ===
            'ASSIGNED',
        ),
      ).toHaveLength(1);

      const auditRows =
        await getAuditRows(
          incidentId,
        );

      expect(
        auditRows.filter(
          (row) =>
            row.action ===
            'INCIDENT_TRIAGED',
        ),
      ).toHaveLength(1);

      expect(
        auditRows.filter(
          (row) =>
            row.action ===
            'INCIDENT_ASSIGNED',
        ),
      ).toHaveLength(1);
    },
  );

  it('preserves a committed lifecycle transition when post-commit delivery fails',
    async () => {
      await provisionTouristAndOperator();

      const incidentId =
        await createSos();

      publishIncidentLifecycleChanged
        .mockRejectedValueOnce(
          new Error(
            'Synthetic Stage 9 lifecycle delivery failure.',
          ),
        );

      const response =
        await socPost(
          operatorAToken,
          incidentId,
          'acknowledge',
        ).expect(201);

      expect(response.body)
        .toMatchObject({
          changed: true,
          incident: {
            id: incidentId,
            status: 'ACKNOWLEDGED',
          },
        });

      expect(
        publishIncidentLifecycleChanged,
      ).toHaveBeenCalledTimes(1);

      const rows =
        await dataSource.query<
          Array<{ status: string }>
        >(
          `
            SELECT status
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(rows).toEqual([
        {
          status: 'ACKNOWLEDGED',
        },
      ]);

      const events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.map(
          (event) =>
            event.newStatus,
        ),
      ).toEqual([
        'REPORTED',
        'ACKNOWLEDGED',
      ]);

      const auditRows =
        await getAuditRows(
          incidentId,
        );

      expect(
        auditRows.map(
          (row) => row.action,
        ),
      ).toEqual([
        'INCIDENT_ACKNOWLEDGED',
      ]);
    },
  );

  it('serializes concurrent lifecycle actions so only one transition is persisted',
    async () => {
      await provisionTouristAndOperator();
      await provisionResponder();

      await provisionResponder(
        responderBUserId,
        responderBAuthUserId,
      );

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      const [
        firstTriage,
        secondTriage,
      ] = await Promise.all([
        socPost(
          operatorAToken,
          incidentId,
          'triage',
          {
            note:
              'Concurrent triage.',
          },
        ),
        socPost(
          operatorAToken,
          incidentId,
          'triage',
          {
            note:
              'Concurrent triage.',
          },
        ),
      ]);

      expect(
        [
          firstTriage.status,
          secondTriage.status,
        ],
      ).toEqual([201, 201]);

      expect(
        [
          firstTriage.body.changed,
          secondTriage.body.changed,
        ].sort(),
      ).toEqual(
        [false, true].sort(),
      );

      const [
        firstAssignment,
        secondAssignment,
      ] = await Promise.all([
        socPost(
          operatorAToken,
          incidentId,
          'assign',
          {
            responderUserId:
              responderAUserId,
            note:
              'Concurrent assignment.',
          },
        ),
        socPost(
          operatorAToken,
          incidentId,
          'assign',
          {
            responderUserId:
              responderBUserId,
            note:
              'Concurrent assignment.',
          },
        ),
      ]);

      expect(
        [
          firstAssignment.status,
          secondAssignment.status,
        ].sort(),
      ).toEqual(
        [201, 409].sort(),
      );

      const rows =
        await dataSource.query<
          Array<{
            status: string;
            responderUserId: string;
          }>
        >(
          `
            SELECT
              status,
              assigned_responder_user_id
                AS "responderUserId"
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(rows[0].status)
        .toBe('ASSIGNED');

      expect([
        responderAUserId,
        responderBUserId,
      ]).toContain(
        rows[0].responderUserId,
      );

      const events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.filter(
          (event) =>
            event.newStatus ===
            'TRIAGED',
        ),
      ).toHaveLength(1);

      expect(
        events.filter(
          (event) =>
            event.newStatus ===
            'ASSIGNED',
        ),
      ).toHaveLength(1);

      const auditRows =
        await getAuditRows(
          incidentId,
        );

      expect(
        auditRows.filter(
          (row) =>
            row.action ===
            'INCIDENT_TRIAGED',
        ),
      ).toHaveLength(1);

      expect(
        auditRows.filter(
          (row) =>
            row.action ===
            'INCIDENT_ASSIGNED',
        ),
      ).toHaveLength(1);
    },
  );
  it('reassigns an assigned incident with durable history, stale-write protection, audit, and idempotent retry',
    async () => {
      await provisionTouristAndOperator();

      await provisionResponder();

      await provisionResponder(
        responderBUserId,
        responderBAuthUserId,
      );

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      await triage(
        incidentId,
        'Ready for responder assignment.',
      );

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderAUserId,
          note:
            'Initial responder assignment.',
        },
      ).expect(201);

      publishIncidentAssignmentChanged
        .mockClear();

      const reassigned =
        await socPost(
          operatorAToken,
          incidentId,
          'reassign',
          {
            expectedResponderUserId:
              responderAUserId,
            responderUserId:
              responderBUserId,
            note:
              'Operational reassignment.',
          },
        ).expect(201);

      expect(reassigned.body)
        .toMatchObject({
          changed: true,
          incident: {
            status: 'ASSIGNED',
            assignment: {
              responderUserId:
                responderBUserId,
            },
            allowedNextActions: [
              'START_RESPONSE',
            ],
          },
        });

      const exactRetry =
        await socPost(
          operatorAToken,
          incidentId,
          'reassign',
          {
            expectedResponderUserId:
              responderAUserId,
            responderUserId:
              responderBUserId,
            note:
              'Operational reassignment.',
          },
        ).expect(201);

      expect(exactRetry.body.changed)
        .toBe(false);

      await socPost(
        operatorAToken,
        incidentId,
        'reassign',
        {
          expectedResponderUserId:
            responderAUserId,
          responderUserId:
            responderBUserId,
          note:
            'Changed stale reassignment.',
        },
      ).expect(409);

      const detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        detail.body.assignmentHistory,
      ).toHaveLength(2);

      expect(
        detail.body.assignmentHistory[0],
      ).toMatchObject({
        responderUserId:
          responderAUserId,
        state: 'REASSIGNED',
        assignmentNote:
          'Initial responder assignment.',
        reassignedByUserId:
          operatorAUserId,
        reassignmentNote:
          'Operational reassignment.',
      });

      expect(
        detail.body.assignmentHistory[0]
          .reassignedAt,
      ).toEqual(expect.any(String));

      expect(
        detail.body.assignmentHistory[1],
      ).toMatchObject({
        responderUserId:
          responderBUserId,
        assignedByUserId:
          operatorAUserId,
        state: 'ASSIGNED',
        assignmentNote:
          'Operational reassignment.',
        respondingAt: null,
        completedAt: null,
        reassignedAt: null,
      });

      const events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.map(
          (event) =>
            event.newStatus,
        ),
      ).toEqual([
        'REPORTED',
        'ACKNOWLEDGED',
        'TRIAGED',
        'ASSIGNED',
      ]);

      const auditRows =
        await getAuditRows(
          incidentId,
        );

      expect(
        auditRows.filter(
          (row) =>
            row.action ===
            'INCIDENT_RESPONDER_REASSIGNED',
        ),
      ).toHaveLength(1);

      expect(
        auditRows.find(
          (row) =>
            row.action ===
            'INCIDENT_RESPONDER_REASSIGNED',
        ),
      ).toMatchObject({
        actorUserId:
          operatorAUserId,
        metadata: {
          incidentStatus:
            'ASSIGNED',
          previousResponderUserId:
            responderAUserId,
          responderUserId:
            responderBUserId,
          note:
            'Operational reassignment.',
        },
      });

      expect(
        publishIncidentAssignmentChanged,
      ).toHaveBeenCalledTimes(1);

      expect(
        publishIncidentAssignmentChanged,
      ).toHaveBeenCalledWith({
        incidentId,
        touristUserId,
        previousAssignedResponderUserId:
          responderAUserId,
        assignedResponderUserId:
          responderBUserId,
        updatedAt:
          reassigned.body.incident
            .updatedAt,
      });
    },
  );

  it('reassigns a responding incident without a fake lifecycle event and requires the replacement responder to start responding',
    async () => {
      await provisionTouristAndOperator();

      await provisionResponder();

      await provisionResponder(
        responderBUserId,
        responderBAuthUserId,
      );

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      await triage(
        incidentId,
        'Response workflow triage.',
      );

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderAUserId,
          note:
            'Responder Alpha assigned.',
        },
      ).expect(201);

      await socPost(
        operatorAToken,
        incidentId,
        'start-response',
        {
          note:
            'Responder Alpha responding.',
        },
      ).expect(201);

      publishIncidentAssignmentChanged
        .mockClear();

      const reassigned =
        await socPost(
          operatorAToken,
          incidentId,
          'reassign',
          {
            expectedResponderUserId:
              responderAUserId,
            responderUserId:
              responderBUserId,
            note:
              'Transfer active response.',
          },
        ).expect(201);

      expect(reassigned.body)
        .toMatchObject({
          changed: true,
          incident: {
            status: 'RESPONDING',
            assignment: {
              responderUserId:
                responderBUserId,
            },
            allowedNextActions: [
              'START_RESPONSE',
            ],
          },
        });

      let detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        detail.body.allowedNextActions,
      ).toEqual(['START_RESPONSE']);

      const listAfterReassignment =
        await request(
          app.getHttpServer(),
        )
          .get('/api/v1/soc/incidents')
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      const listedAfterReassignment =
        listAfterReassignment.body.find(
          (listedIncident: {
            id: string;
          }) =>
            listedIncident.id ===
            incidentId,
        );

      expect(
        listedAfterReassignment,
      ).toBeDefined();

      expect(
        listedAfterReassignment
          .allowedNextActions,
      ).toEqual(['START_RESPONSE']);

      expect(
        detail.body.assignmentHistory,
      ).toHaveLength(2);

      expect(
        detail.body.assignmentHistory[0],
      ).toMatchObject({
        responderUserId:
          responderAUserId,
        state: 'REASSIGNED',
        respondingByUserId:
          operatorAUserId,
        respondingNote:
          'Responder Alpha responding.',
        reassignedByUserId:
          operatorAUserId,
        reassignmentNote:
          'Transfer active response.',
      });

      expect(
        detail.body.assignmentHistory[0]
          .respondingAt,
      ).toEqual(expect.any(String));

      expect(
        detail.body.assignmentHistory[1],
      ).toMatchObject({
        responderUserId:
          responderBUserId,
        state: 'ASSIGNED',
        respondingAt: null,
      });

      let events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.filter(
          (event) =>
            event.newStatus ===
            'RESPONDING',
        ),
      ).toHaveLength(1);

      await socPost(
        operatorAToken,
        incidentId,
        'resolve',
        {
          note:
            'Cannot resolve before replacement response starts.',
        },
      ).expect(409);

      const replacementStarted =
        await socPost(
          operatorAToken,
          incidentId,
          'start-response',
          {
            note:
              'Responder Bravo responding.',
          },
        ).expect(201);

      expect(
        replacementStarted.body,
      ).toMatchObject({
        changed: true,
        incident: {
          status: 'RESPONDING',
          allowedNextActions: [
            'RESOLVE',
          ],
        },
      });

      const replacementRetry =
        await socPost(
          operatorAToken,
          incidentId,
          'start-response',
          {
            note:
              'Responder Bravo responding.',
          },
        ).expect(201);

      expect(
        replacementRetry.body.changed,
      ).toBe(false);

      detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        detail.body.allowedNextActions,
      ).toEqual(['RESOLVE']);

      const listAfterReplacementStarted =
        await request(
          app.getHttpServer(),
        )
          .get('/api/v1/soc/incidents')
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      const listedAfterReplacementStarted =
        listAfterReplacementStarted.body.find(
          (listedIncident: {
            id: string;
          }) =>
            listedIncident.id ===
            incidentId,
        );

      expect(
        listedAfterReplacementStarted,
      ).toBeDefined();

      expect(
        listedAfterReplacementStarted
          .allowedNextActions,
      ).toEqual(['RESOLVE']);

      expect(
        detail.body.assignmentHistory[1],
      ).toMatchObject({
        responderUserId:
          responderBUserId,
        state: 'RESPONDING',
        respondingByUserId:
          operatorAUserId,
        respondingNote:
          'Responder Bravo responding.',
      });

      expect(
        detail.body.assignmentHistory[1]
          .respondingAt,
      ).toEqual(expect.any(String));

      events =
        await getStatusEvents(
          incidentId,
        );

      expect(
        events.filter(
          (event) =>
            event.newStatus ===
            'RESPONDING',
        ),
      ).toHaveLength(1);

      const assignmentAuditRows =
        await dataSource.query<
          Array<{
            action: string;
            actorUserId: string;
            metadata:
              Record<string, unknown>;
          }>
        >(
          `
            SELECT
              action,
              actor_user_id
                AS "actorUserId",
              metadata
            FROM audit_logs
            WHERE resource_type =
              'RESPONDER_ASSIGNMENT'
              AND action =
                'RESPONDER_ASSIGNMENT_RESPONDING'
            ORDER BY created_at ASC
          `,
        );

      expect(
        assignmentAuditRows,
      ).toHaveLength(1);

      expect(
        assignmentAuditRows[0],
      ).toMatchObject({
        action:
          'RESPONDER_ASSIGNMENT_RESPONDING',
        actorUserId:
          operatorAUserId,
        metadata: {
          incidentId,
          responderUserId:
            responderBUserId,
          incidentStatus:
            'RESPONDING',
          note:
            'Responder Bravo responding.',
        },
      });

      expect(
        publishIncidentAssignmentChanged,
      ).toHaveBeenCalledTimes(2);

      await socPost(
        operatorAToken,
        incidentId,
        'resolve',
        {
          note:
            'Replacement response completed.',
        },
      ).expect(201);

      detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(detail.body.status)
        .toBe('RESOLVED');

      expect(
        detail.body.assignmentHistory[1],
      ).toMatchObject({
        responderUserId:
          responderBUserId,
        state: 'COMPLETED',
        completionNote:
          'Replacement response completed.',
        completedByUserId:
          operatorAUserId,
      });

      expect(
        detail.body.assignmentHistory[1]
          .completedAt,
      ).toEqual(expect.any(String));
    },
  );

  it('exposes SOC incident detail with chronological timeline and backend-controlled next actions',
    async () => {
      await provisionTouristAndOperator();

      const incidentId =
        await createSos();

      let detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(detail.body)
        .toMatchObject({
          id: incidentId,
          status: 'REPORTED',
          allowedNextActions: [
            'ACKNOWLEDGE',
          ],
        });

      expect(
        detail.body.timeline,
      ).toHaveLength(1);

      expect(
        detail.body.timeline[0],
      ).toMatchObject({
        actorUserId:
          touristUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
      });

      await acknowledge(incidentId);

      detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        detail.body.allowedNextActions,
      ).toEqual(['TRIAGE']);

      expect(
        detail.body.timeline.map(
          (event: {
            newStatus: string;
          }) => event.newStatus,
        ),
      ).toEqual([
        'REPORTED',
        'ACKNOWLEDGED',
      ]);

      await triage(
        incidentId,
        'Detail read-model triage.',
      );

      detail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        detail.body.allowedNextActions,
      ).toEqual(['ASSIGN']);

      expect(
        detail.body.timeline.map(
          (event: {
            newStatus: string;
          }) => event.newStatus,
        ),
      ).toEqual([
        'REPORTED',
        'ACKNOWLEDGED',
        'TRIAGED',
      ]);
    },
  );

  it('reads SOC incident detail with repeatable-read snapshot isolation',
    async () => {
      await provisionTouristAndOperator();

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      const transactionSpy =
        jest.spyOn(
          dataSource,
          'transaction',
        );

      try {
        const detail =
          await request(
            app.getHttpServer(),
          )
            .get(
              `/api/v1/soc/incidents/${incidentId}`,
            )
            .set(
              'Authorization',
              `Bearer ${operatorAToken}`,
            )
            .expect(200);

        expect(detail.body.status)
          .toBe('ACKNOWLEDGED');

        expect(
          detail.body.timeline.map(
            (event: {
              newStatus: string;
            }) => event.newStatus,
          ),
        ).toEqual([
          'REPORTED',
          'ACKNOWLEDGED',
        ]);

        expect(
          transactionSpy,
        ).toHaveBeenCalledWith(
          'REPEATABLE READ',
          expect.any(Function),
        );
      } finally {
        transactionSpy.mockRestore();
      }
    },
  );

  it('updates responder availability with audit history and prevents assignment while unavailable',
    async () => {
      await provisionTouristAndOperator();

      await provisionResponder(
        responderAUserId,
        responderAAuthUserId,
        UserStatus.ACTIVE,
        'Responder Alpha',
        'Team North',
      );

      await request(
        app.getHttpServer(),
      )
        .patch(
          `/api/v1/soc/responders/${responderAUserId}/availability`,
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .send({
          availability:
            'UNAVAILABLE',
          note:
            'Tourist cannot change responder availability.',
        })
        .expect(403);

      const unavailableResponse =
        await request(
          app.getHttpServer(),
        )
          .patch(
            `/api/v1/soc/responders/${responderAUserId}/availability`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .send({
            availability:
              'UNAVAILABLE',
            note:
              'Responder temporarily unavailable.',
          })
          .expect(200);

      expect(
        unavailableResponse.body,
      ).toEqual({
        changed: true,
        userId:
          responderAUserId,
        availability:
          'UNAVAILABLE',
      });

      const retryResponse =
        await request(
          app.getHttpServer(),
        )
          .patch(
            `/api/v1/soc/responders/${responderAUserId}/availability`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .send({
            availability:
              'UNAVAILABLE',
            note:
              'Responder temporarily unavailable.',
          })
          .expect(200);

      expect(
        retryResponse.body,
      ).toEqual({
        changed: false,
        userId:
          responderAUserId,
        availability:
          'UNAVAILABLE',
      });

      const responderList =
        await request(
          app.getHttpServer(),
        )
          .get(
            '/api/v1/soc/responders',
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        responderList.body,
      ).toEqual([
        {
          userId:
            responderAUserId,
          displayName:
            'Responder Alpha',
          teamLabel:
            'Team North',
          availability:
            'UNAVAILABLE',
          operationalState:
            'UNAVAILABLE',
          assignable: false,
        },
      ]);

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
            WHERE
              action =
                'RESPONDER_AVAILABILITY_UPDATED'
              AND resource_id = $1
            ORDER BY created_at ASC
          `,
          [responderAUserId],
        );

      expect(auditRows).toHaveLength(1);

      expect(auditRows[0]).toEqual({
        actorUserId:
          operatorAUserId,
        action:
          'RESPONDER_AVAILABILITY_UPDATED',
        resourceType:
          'RESPONDER_PROFILE',
        resourceId:
          responderAUserId,
        metadata: {
          fromAvailability:
            'AVAILABLE',
          toAvailability:
            'UNAVAILABLE',
          note:
            'Responder temporarily unavailable.',
        },
      });

      const incidentId =
        await createSos();

      await acknowledge(incidentId);

      await triage(
        incidentId,
        'Ready for assignment.',
      );

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderAUserId,
          note:
            'Unavailable responder must not be assigned.',
        },
      ).expect(400);

      const incidentRows =
        await dataSource.query<
          Array<{
            status: string;
            responderUserId:
              string | null;
          }>
        >(
          `
            SELECT
              status,
              assigned_responder_user_id
                AS "responderUserId"
            FROM incidents
            WHERE id = $1
          `,
          [incidentId],
        );

      expect(
        incidentRows[0],
      ).toEqual({
        status: 'TRIAGED',
        responderUserId: null,
      });
    },
  );

  it('lists only ACTIVE responder accounts as SOC assignment options',
    async () => {
      await provisionTouristAndOperator();

      await provisionResponder();

      await provisionResponder(
        disabledResponderUserId,
        disabledResponderAuthUserId,
        UserStatus.DISABLED,
      );

      await insertApplicationUser(
        responderBUserId,
        responderBAuthUserId,
        UserRole.SOC_OPERATOR,
      );

      await request(
        app.getHttpServer(),
      )
        .get(
          '/api/v1/soc/responders',
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .expect(403);

      const response =
        await request(
          app.getHttpServer(),
        )
          .get(
            '/api/v1/soc/responders',
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(response.body)
        .toEqual([
          {
            userId:
              responderAUserId,
            displayName: null,
            teamLabel: null,
            availability:
              'AVAILABLE',
            operationalState:
              'AVAILABLE',
            assignable: true,
          },
        ]);
    },
  );

  it('exposes only the Tourist responder operational status as assignment work progresses',
    async () => {
      await provisionTouristAndOperator();
      await provisionResponder();

      const incidentId =
        await createSos();

      const readTouristIncident =
        async () => {
          const response =
            await request(
              app.getHttpServer(),
            )
              .get('/api/v1/incidents/me')
              .set(
                'Authorization',
                `Bearer ${touristToken}`,
              )
              .expect(200);

          const incident =
            response.body.find(
              (
                listedIncident: {
                  id: string;
                },
              ) =>
                listedIncident.id ===
                incidentId,
            );

          expect(incident)
            .toBeDefined();

          return incident;
        };

      expect(
        (
          await readTouristIncident()
        ).responderStatus,
      ).toBeNull();

      await acknowledge(incidentId);

      await triage(
        incidentId,
        'Prepare Tourist responder-status test.',
      );

      await socPost(
        operatorAToken,
        incidentId,
        'assign',
        {
          responderUserId:
            responderAUserId,
          note:
            'Responder assigned for Tourist status test.',
        },
      ).expect(201);

      const assigned =
        await readTouristIncident();

      expect(assigned)
        .toMatchObject({
          id: incidentId,
          status: 'ASSIGNED',
          responderStatus:
            'ASSIGNED',
        });

      expect(assigned)
        .not.toHaveProperty('assignment');

      expect(assigned)
        .not.toHaveProperty(
          'assignmentHistory',
        );

      await socPost(
        operatorAToken,
        incidentId,
        'start-response',
        {
          note:
            'Responder started for Tourist status test.',
        },
      ).expect(201);

      const responding =
        await readTouristIncident();

      expect(responding)
        .toMatchObject({
          id: incidentId,
          status: 'RESPONDING',
          responderStatus:
            'RESPONDING',
        });

      await socPost(
        operatorAToken,
        incidentId,
        'resolve',
        {
          note:
            'Responder completed Tourist status test.',
        },
      ).expect(201);

      const completed =
        await readTouristIncident();

      expect(completed)
        .toMatchObject({
          id: incidentId,
          status: 'RESOLVED',
          responderStatus:
            'COMPLETED',
        });

      expect(completed)
        .not.toHaveProperty(
          'responderUserId',
        );

      expect(completed)
        .not.toHaveProperty(
          'assignment',
        );
    },
  );

  it('enforces closed-owner-only feedback submission and exposes feedback only through the intended read models',
    async () => {
      await provisionTouristAndOperator();
      await provisionResponder();

      /*
       * Reuse operator B's auth identity as a second TOURIST
       * application account in this isolated test so ownership
       * behavior is exercised through the real auth guards.
       */
      await insertApplicationUser(
        operatorBUserId,
        operatorBAuthUserId,
        UserRole.TOURIST,
      );

      const incidentId =
        await createSos();

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/incidents/${incidentId}/feedback`,
        )
        .set(
          'Authorization',
          `Bearer ${operatorBToken}`,
        )
        .send({
          rating: 5,
        })
        .expect(404);

      for (
        const invalidBody
        of [
          {
            rating: 0,
          },
          {
            rating: 6,
          },
          {
            rating: 1.5,
          },
          {
            rating: 5,
            comment: '   ',
          },
        ]
      ) {
        await request(
          app.getHttpServer(),
        )
          .post(
            `/api/v1/incidents/${incidentId}/feedback`,
          )
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .send(invalidBody)
          .expect(400);
      }

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/incidents/${incidentId}/feedback`,
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .send({
          rating: 4,
        })
        .expect(409);

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/incidents/${incidentId}/feedback/dismiss`,
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .expect(409);

      await closeIncidentForFeedback(
        incidentId,
      );

      const beforeSubmission =
        await request(
          app.getHttpServer(),
        )
          .get('/api/v1/incidents/me')
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .expect(200);

      expect(beforeSubmission.body)
        .toHaveLength(1);

      expect(
        beforeSubmission.body[0],
      ).toMatchObject({
        id: incidentId,
        status: 'CLOSED',
        feedbackSubmitted: false,
        feedbackDismissed: false,
      });

      expect(
        beforeSubmission.body[0],
      ).not.toHaveProperty('feedback');

      const submitted =
        await request(
          app.getHttpServer(),
        )
          .post(
            `/api/v1/incidents/${incidentId}/feedback`,
          )
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .send({
            rating: 5,
            comment:
              '  Testing the feedback form....  ',
          })
          .expect(200);

      expect(submitted.body)
        .toEqual({
          submitted: true,
        });

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/incidents/${incidentId}/feedback`,
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .send({
          rating: 4,
        })
        .expect(409);

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/incidents/${incidentId}/feedback/dismiss`,
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .expect(409);

      const touristList =
        await request(
          app.getHttpServer(),
        )
          .get('/api/v1/incidents/me')
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .expect(200);

      expect(
        touristList.body[0],
      ).toMatchObject({
        id: incidentId,
        feedbackSubmitted: true,
        feedbackDismissed: false,
      });

      expect(
        touristList.body[0],
      ).not.toHaveProperty('feedback');

      const socList =
        await request(
          app.getHttpServer(),
        )
          .get('/api/v1/soc/incidents')
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(socList.body)
        .toHaveLength(1);

      expect(
        socList.body[0],
      ).not.toHaveProperty(
        'feedbackSubmitted',
      );

      expect(
        socList.body[0],
      ).not.toHaveProperty(
        'feedbackDismissed',
      );

      const socDetail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(socDetail.body)
        .not.toHaveProperty(
          'feedbackSubmitted',
        );

      expect(socDetail.body)
        .not.toHaveProperty(
          'feedbackDismissed',
        );

      expect(
        socDetail.body.feedback,
      ).toEqual({
        rating: 5,
        comment:
          'Testing the feedback form....',
        createdAt:
          expect.any(String),
      });
    },
  );

  it('persists feedback dismissal idempotently and never exposes dismissal as SOC feedback',
    async () => {
      await provisionTouristAndOperator();
      await provisionResponder();

      const incidentId =
        await createSos();

      await closeIncidentForFeedback(
        incidentId,
      );

      const firstDismissal =
        await request(
          app.getHttpServer(),
        )
          .post(
            `/api/v1/incidents/${incidentId}/feedback/dismiss`,
          )
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .expect(200);

      expect(firstDismissal.body)
        .toEqual({
          dismissed: true,
          changed: true,
        });

      const repeatedDismissal =
        await request(
          app.getHttpServer(),
        )
          .post(
            `/api/v1/incidents/${incidentId}/feedback/dismiss`,
          )
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .expect(200);

      expect(repeatedDismissal.body)
        .toEqual({
          dismissed: true,
          changed: false,
        });

      await request(
        app.getHttpServer(),
      )
        .post(
          `/api/v1/incidents/${incidentId}/feedback`,
        )
        .set(
          'Authorization',
          `Bearer ${touristToken}`,
        )
        .send({
          rating: 5,
          comment:
            'This must stay blocked after dismissal.',
        })
        .expect(409);

      const touristList =
        await request(
          app.getHttpServer(),
        )
          .get('/api/v1/incidents/me')
          .set(
            'Authorization',
            `Bearer ${touristToken}`,
          )
          .expect(200);

      expect(
        touristList.body[0],
      ).toMatchObject({
        id: incidentId,
        status: 'CLOSED',
        feedbackSubmitted: false,
        feedbackDismissed: true,
      });

      expect(
        touristList.body[0],
      ).not.toHaveProperty('feedback');

      const socDetail =
        await request(
          app.getHttpServer(),
        )
          .get(
            `/api/v1/soc/incidents/${incidentId}`,
          )
          .set(
            'Authorization',
            `Bearer ${operatorAToken}`,
          )
          .expect(200);

      expect(
        socDetail.body.feedback,
      ).toBeNull();

      expect(socDetail.body)
        .not.toHaveProperty(
          'feedbackSubmitted',
        );

      expect(socDetail.body)
        .not.toHaveProperty(
          'feedbackDismissed',
        );
    },
  );

});
