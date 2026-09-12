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
import {
  configureApplication,
} from '../src/configure-app';
import {
  IncidentDeliveryPublisher,
  type IncidentMessageCreatedDelivery,
} from '../src/incidents/incident-delivery.publisher';

const touristAUserId =
  '86000000-0000-4000-8000-000000000001';
const touristAAuthUserId =
  '86000000-0000-4000-8000-000000000002';
const touristBUserId =
  '86000000-0000-4000-8000-000000000003';
const touristBAuthUserId =
  '86000000-0000-4000-8000-000000000004';

const operatorUserId =
  '86000000-0000-4000-8000-000000000005';
const operatorAuthUserId =
  '86000000-0000-4000-8000-000000000006';
const supervisorUserId =
  '86000000-0000-4000-8000-000000000007';
const supervisorAuthUserId =
  '86000000-0000-4000-8000-000000000008';

const responderAUserId =
  '86000000-0000-4000-8000-000000000009';
const responderAAuthUserId =
  '86000000-0000-4000-8000-000000000010';
const responderBUserId =
  '86000000-0000-4000-8000-000000000011';
const responderBAuthUserId =
  '86000000-0000-4000-8000-000000000012';

const touristAToken =
  'valid-stage10-tourist-a-token';
const touristBToken =
  'valid-stage10-tourist-b-token';
const operatorToken =
  'valid-stage10-operator-token';
const supervisorToken =
  'valid-stage10-supervisor-token';
const responderAToken =
  'valid-stage10-responder-a-token';
const responderBToken =
  'valid-stage10-responder-b-token';

const touristARequestId =
  '87000000-0000-4000-8000-000000000001';

const messageIdA =
  '88000000-0000-4000-8000-000000000001';
const messageIdB =
  '88000000-0000-4000-8000-000000000002';
const messageIdC =
  '88000000-0000-4000-8000-000000000003';
const messageIdD =
  '88000000-0000-4000-8000-000000000004';
const messageIdE =
  '88000000-0000-4000-8000-000000000005';
const messageIdF =
  '88000000-0000-4000-8000-000000000006';

interface MessageRow {
  id: string;
  incidentId: string;
  senderUserId: string;
  clientMessageId: string | null;
  type: string;
  textContent: string | null;
}

describe('Incident messaging API (e2e)', () => {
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
          'stage10-tourist-a@example.com',
        authenticationMethods: [],
      },
    ],
    [
      touristBToken,
      {
        authUserId:
          touristBAuthUserId,
        email:
          'stage10-tourist-b@example.com',
        authenticationMethods: [],
      },
    ],
    [
      operatorToken,
      {
        authUserId:
          operatorAuthUserId,
        email:
          'stage10-operator@example.com',
        authenticationMethods: [],
      },
    ],
    [
      supervisorToken,
      {
        authUserId:
          supervisorAuthUserId,
        email:
          'stage10-supervisor@example.com',
        authenticationMethods: [],
      },
    ],
    [
      responderAToken,
      {
        authUserId:
          responderAAuthUserId,
        email:
          'stage10-responder-a@example.com',
        authenticationMethods: [],
      },
    ],
    [
      responderBToken,
      {
        authUserId:
          responderBAuthUserId,
        email:
          'stage10-responder-b@example.com',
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
            'Unexpected token in Stage 10 messaging test.',
          );
        }

        return identity;
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  const publishIncidentCreated =
    jest.fn(
      async (): Promise<void> => {},
    );

  const publishIncidentLifecycleChanged =
    jest.fn(
      async (): Promise<void> => {},
    );

  const publishIncidentMessageCreated =
    jest.fn(
      async (
        _delivery:
          IncidentMessageCreatedDelivery,
      ): Promise<void> => {},
    );

  const deliveryPublisher:
    IncidentDeliveryPublisher = {
      publishIncidentCreated,
      publishIncidentLifecycleChanged,
      publishIncidentMessageCreated,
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
        incident_messages,
        incident_attachments,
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

    publishIncidentCreated
      .mockReset();
    publishIncidentCreated
      .mockResolvedValue(undefined);

    publishIncidentLifecycleChanged
      .mockReset();
    publishIncidentLifecycleChanged
      .mockResolvedValue(undefined);

    publishIncidentMessageCreated
      .mockReset();
    publishIncidentMessageCreated
      .mockResolvedValue(undefined);

    await provisionUsers();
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

  async function provisionUsers():
    Promise<void> {
    await insertApplicationUser(
      touristAUserId,
      touristAAuthUserId,
      UserRole.TOURIST,
    );

    await insertApplicationUser(
      touristBUserId,
      touristBAuthUserId,
      UserRole.TOURIST,
    );

    await insertApplicationUser(
      operatorUserId,
      operatorAuthUserId,
      UserRole.SOC_OPERATOR,
    );

    await insertApplicationUser(
      supervisorUserId,
      supervisorAuthUserId,
      UserRole.SOC_SUPERVISOR,
    );

    await insertApplicationUser(
      responderAUserId,
      responderAAuthUserId,
      UserRole.RESPONDER,
    );

    await insertApplicationUser(
      responderBUserId,
      responderBAuthUserId,
      UserRole.RESPONDER,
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
          `Bearer ${touristAToken}`,
        )
        .send({
          clientRequestId:
            touristARequestId,
        })
        .expect(200);

    return response.body.incident.id;
  }

  function messagePath(
    incidentId: string,
  ): string {
    return (
      `/api/v1/incidents/` +
      `${incidentId}/messages`
    );
  }

  function listMessages(
    token: string,
    incidentId: string,
    query = '',
  ) {
    return request(
      app.getHttpServer(),
    )
      .get(
        messagePath(incidentId) +
          query,
      )
      .set(
        'Authorization',
        `Bearer ${token}`,
      );
  }

  function postMessage(
    token: string,
    incidentId: string,
    body: unknown,
  ) {
    return request(
      app.getHttpServer(),
    )
      .post(
        messagePath(incidentId),
      )
      .set(
        'Authorization',
        `Bearer ${token}`,
      )
      .send(body);
  }

  function createText(
    token: string,
    incidentId: string,
    clientMessageId: string,
    text: string,
  ) {
    return postMessage(
      token,
      incidentId,
      {
        clientMessageId,
        type: 'TEXT',
        text,
      },
    );
  }

  async function prepareAssignedIncident(
    incidentId: string,
  ): Promise<void> {
    await request(
      app.getHttpServer(),
    )
      .post(
        `/api/v1/soc/incidents/${incidentId}/acknowledge`,
      )
      .set(
        'Authorization',
        `Bearer ${operatorToken}`,
      )
      .expect(201);

    await request(
      app.getHttpServer(),
    )
      .post(
        `/api/v1/soc/incidents/${incidentId}/triage`,
      )
      .set(
        'Authorization',
        `Bearer ${operatorToken}`,
      )
      .send({
        note:
          'Stage 10 messaging triage.',
      })
      .expect(201);

    await request(
      app.getHttpServer(),
    )
      .post(
        `/api/v1/soc/incidents/${incidentId}/assign`,
      )
      .set(
        'Authorization',
        `Bearer ${operatorToken}`,
      )
      .send({
        responderUserId:
          responderAUserId,
        note:
          'Assign responder for communication test.',
      })
      .expect(201);
  }

  async function resolveIncident(
    incidentId: string,
  ): Promise<void> {
    await prepareAssignedIncident(
      incidentId,
    );

    await request(
      app.getHttpServer(),
    )
      .post(
        `/api/v1/soc/incidents/${incidentId}/start-response`,
      )
      .set(
        'Authorization',
        `Bearer ${operatorToken}`,
      )
      .send({
        note:
          'Response started for messaging test.',
      })
      .expect(201);

    await request(
      app.getHttpServer(),
    )
      .post(
        `/api/v1/soc/incidents/${incidentId}/resolve`,
      )
      .set(
        'Authorization',
        `Bearer ${operatorToken}`,
      )
      .send({
        note:
          'Resolved for messaging test.',
      })
      .expect(201);
  }

  async function closeResolvedIncident(
    incidentId: string,
  ): Promise<void> {
    await request(
      app.getHttpServer(),
    )
      .post(
        `/api/v1/soc/incidents/${incidentId}/close`,
      )
      .set(
        'Authorization',
        `Bearer ${operatorToken}`,
      )
      .send({
        note:
          'Closed for messaging history test.',
      })
      .expect(201);
  }

  async function closeIncident(
    incidentId: string,
  ): Promise<void> {
    await resolveIncident(
      incidentId,
    );

    await closeResolvedIncident(
      incidentId,
    );
  }

  async function getMessageRows(
    incidentId: string,
  ): Promise<MessageRow[]> {
    return dataSource.query<
      MessageRow[]
    >(
      `
        SELECT
          id,
          incident_id AS "incidentId",
          sender_user_id AS "senderUserId",
          client_message_id AS "clientMessageId",
          type,
          text_content AS "textContent"
        FROM incident_messages
        WHERE incident_id = $1
        ORDER BY created_at ASC, id ASC
      `,
      [incidentId],
    );
  }

  it('allows the tourist to persist and read text messages for their own incident', async () => {
    const incidentId =
      await createSos();

    const created =
      await createText(
        touristAToken,
        incidentId,
        messageIdA,
        'I am near the marked trail and need assistance.',
      );

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      created: true,
      message: {
        incidentId,
        senderUserId:
          touristAUserId,
        senderRole:
          UserRole.TOURIST,
        clientMessageId:
          messageIdA,
        type: 'TEXT',
        textContent:
          'I am near the marked trail and need assistance.',
        attachment: null,
      },
    });

    const history =
      await listMessages(
        touristAToken,
        incidentId,
      ).expect(200);

    expect(history.body.nextCursor)
      .toBeNull();

    expect(history.body.messages)
      .toHaveLength(1);

    expect(history.body.messages[0])
      .toMatchObject({
        senderUserId:
          touristAUserId,
        senderRole:
          UserRole.TOURIST,
        type: 'TEXT',
      });

    const rows =
      await getMessageRows(
        incidentId,
      );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      incidentId,
      senderUserId:
        touristAUserId,
      clientMessageId:
        messageIdA,
      type: 'TEXT',
    });
  });

  it('prevents another tourist from reading or writing another tourist incident', async () => {
    const incidentId =
      await createSos();

    await listMessages(
      touristBToken,
      incidentId,
    ).expect(404);

    await createText(
      touristBToken,
      incidentId,
      messageIdA,
      'Unauthorized tourist message.',
    ).expect(404);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(0);
  });

  it('allows SOC operator and supervisor messaging access', async () => {
    const incidentId =
      await createSos();

    await createText(
      operatorToken,
      incidentId,
      messageIdA,
      'SOC operator has acknowledged your update.',
    ).expect(201);

    await createText(
      supervisorToken,
      incidentId,
      messageIdB,
      'SOC supervisor is reviewing the incident.',
    ).expect(201);

    const operatorHistory =
      await listMessages(
        operatorToken,
        incidentId,
      ).expect(200);

    const supervisorHistory =
      await listMessages(
        supervisorToken,
        incidentId,
      ).expect(200);

    expect(
      operatorHistory.body.messages,
    ).toHaveLength(2);

    expect(
      supervisorHistory.body.messages,
    ).toHaveLength(2);

    expect(
      operatorHistory.body.messages.map(
        (message: {
          senderRole: string;
        }) => message.senderRole,
      ),
    ).toEqual([
      UserRole.SOC_OPERATOR,
      UserRole.SOC_SUPERVISOR,
    ]);
  });

  it('denies responders access to incident conversations even when assigned', async () => {
    const incidentId =
      await createSos();

    await createText(
      touristAToken,
      incidentId,
      messageIdA,
      'Tourist incident communication.',
    ).expect(201);

    await prepareAssignedIncident(
      incidentId,
    );

    await listMessages(
      responderAToken,
      incidentId,
    ).expect(403);

    await createText(
      responderAToken,
      incidentId,
      messageIdB,
      'Assigned responder attempts to send.',
    ).expect(403);

    await listMessages(
      responderBToken,
      incidentId,
    ).expect(403);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(1);
  });

  it('rejects invalid text-message bodies and prevents sender identity forgery', async () => {
    const incidentId =
      await createSos();

    await createText(
      touristAToken,
      incidentId,
      messageIdA,
      '   ',
    ).expect(400);

    await createText(
      touristAToken,
      incidentId,
      messageIdB,
      'x'.repeat(4001),
    ).expect(400);

    await postMessage(
      touristAToken,
      incidentId,
      {
        clientMessageId:
          messageIdC,
        type: 'VOICE',
        text:
          'Client cannot manufacture voice messages in Stage 10A.',
      },
    ).expect(400);

    await postMessage(
      touristAToken,
      incidentId,
      {
        clientMessageId:
          messageIdD,
        type: 'TEXT',
        text:
          'Attempted sender forgery.',
        senderUserId:
          operatorUserId,
      },
    ).expect(400);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(0);
  });

  it('makes clientMessageId retries idempotent and rejects conflicting reuse', async () => {
    const incidentId =
      await createSos();

    const first =
      await createText(
        touristAToken,
        incidentId,
        messageIdA,
        'Same persisted emergency context.',
      );

    expect(first.status).toBe(201);
    expect(first.body.created)
      .toBe(true);

    const retry =
      await createText(
        touristAToken,
        incidentId,
        messageIdA,
        'Same persisted emergency context.',
      );

    expect(retry.status).toBe(201);
    expect(retry.body.created)
      .toBe(false);

    expect(retry.body.message.id)
      .toBe(first.body.message.id);

    await createText(
      touristAToken,
      incidentId,
      messageIdA,
      'Different content using the same retry identifier.',
    ).expect(409);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(1);

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledTimes(1);
  });

  it('allows resolved communication and keeps a persisted retry idempotent after closure', async () => {
    const incidentId =
      await createSos();

    await resolveIncident(
      incidentId,
    );

    const first =
      await createText(
        touristAToken,
        incidentId,
        messageIdA,
        'Additional context recorded after resolution.',
      );

    expect(first.status).toBe(201);
    expect(first.body.created)
      .toBe(true);

    await closeResolvedIncident(
      incidentId,
    );

    const retry =
      await createText(
        touristAToken,
        incidentId,
        messageIdA,
        'Additional context recorded after resolution.',
      );

    expect(retry.status).toBe(201);
    expect(retry.body.created)
      .toBe(false);

    expect(retry.body.message.id)
      .toBe(first.body.message.id);

    await createText(
      touristAToken,
      incidentId,
      messageIdB,
      'A genuinely new message after closure.',
    ).expect(409);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(1);

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledTimes(1);
  });

  it('keeps closed-incident history readable while rejecting new messages', async () => {
    const incidentId =
      await createSos();

    await createText(
      touristAToken,
      incidentId,
      messageIdA,
      'Message persisted before closure.',
    ).expect(201);

    await closeIncident(
      incidentId,
    );

    const history =
      await listMessages(
        touristAToken,
        incidentId,
      ).expect(200);

    expect(
      history.body.messages,
    ).toHaveLength(1);

    await createText(
      touristAToken,
      incidentId,
      messageIdB,
      'This should not be accepted after closure.',
    ).expect(409);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(1);
  });

  it('returns deterministic cursor-based conversation history', async () => {
    const incidentId =
      await createSos();

    const first =
      await createText(
        touristAToken,
        incidentId,
        messageIdA,
        'First message.',
      );

    const second =
      await createText(
        operatorToken,
        incidentId,
        messageIdB,
        'Second message.',
      );

    const third =
      await createText(
        touristAToken,
        incidentId,
        messageIdC,
        'Third message.',
      );

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(third.status).toBe(201);

    const latestPage =
      await listMessages(
        touristAToken,
        incidentId,
        '?limit=2',
      ).expect(200);

    expect(
      latestPage.body.messages.map(
        (message: {
          textContent: string;
        }) => message.textContent,
      ),
    ).toEqual([
      'Second message.',
      'Third message.',
    ]);

    expect(
      latestPage.body.nextCursor,
    ).toBe(
      second.body.message.id,
    );

    const olderPage =
      await listMessages(
        touristAToken,
        incidentId,
        `?limit=2&before=${latestPage.body.nextCursor}`,
      ).expect(200);

    expect(
      olderPage.body.messages.map(
        (message: {
          textContent: string;
        }) => message.textContent,
      ),
    ).toEqual([
      'First message.',
    ]);

    expect(
      olderPage.body.nextCursor,
    ).toBeNull();

    await listMessages(
      touristAToken,
      incidentId,
      '?limit=0',
    ).expect(400);

    await listMessages(
      touristAToken,
      incidentId,
      `?before=${messageIdF}`,
    ).expect(400);
  });

  it('publishes MESSAGE_CREATED only after persistence and keeps persistence authoritative when delivery fails', async () => {
    const incidentId =
      await createSos();

    publishIncidentMessageCreated
      .mockImplementationOnce(
        async (
          delivery:
            IncidentMessageCreatedDelivery,
        ): Promise<void> => {
          const rows =
            await getMessageRows(
              delivery.incidentId,
            );

          expect(rows).toHaveLength(1);
          expect(rows[0].clientMessageId)
            .toBe(messageIdA);
        },
      );

    await createText(
      touristAToken,
      incidentId,
      messageIdA,
      'Persist before realtime delivery.',
    ).expect(201);

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        incidentId,
        touristUserId:
          touristAUserId,
      }),
    );

    publishIncidentMessageCreated
      .mockRejectedValueOnce(
        new Error(
          'Simulated realtime delivery failure.',
        ),
      );

    await createText(
      touristAToken,
      incidentId,
      messageIdE,
      'Persistence must survive optional delivery failure.',
    ).expect(201);

    const rows =
      await getMessageRows(
        incidentId,
      );

    expect(rows).toHaveLength(2);
    expect(
      rows.map(
        (row) =>
          row.clientMessageId,
      ),
    ).toEqual([
      messageIdA,
      messageIdE,
    ]);
  });
});
