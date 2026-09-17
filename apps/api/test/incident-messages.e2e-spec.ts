import { createHash } from 'node:crypto';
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
import {
  MAX_VOICE_INCIDENT_MEDIA_BYTES,
  VOICE_AUDIO_METADATA_PARSER,
  type ParseVoiceAudioMetadata,
} from '../src/incidents/voice-incident-media.validator';
import {
  PrivateObjectStorage,
  PrivateObjectStorageError,
  PrivateObjectStorageErrorCode,
  type UploadPrivateObjectInput,
} from '../src/storage/private-object-storage';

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

  const uploadedVoiceObjects =
    new Map<
      string,
      {
        contentType: string;
        bytes: Buffer;
      }
    >();

  const uploadPrivateObject =
    jest.fn(
      async (
        input: UploadPrivateObjectInput,
      ): Promise<void> => {
        uploadedVoiceObjects.set(
          input.storageKey,
          {
            contentType:
              input.contentType,
            bytes:
              Buffer.from(
                input.bytes,
              ),
          },
        );
      },
    );

  const removePrivateObject =
    jest.fn(
      async (
        storageKey: string,
      ): Promise<void> => {
        uploadedVoiceObjects.delete(
          storageKey,
        );
      },
    );

  const createSignedReadUrl =
    jest.fn(
      async (
        storageKey: string,
        expiresInSeconds: number,
      ): Promise<string> => {
        if (
          !uploadedVoiceObjects.has(
            storageKey,
          )
        ) {
          throw new PrivateObjectStorageError(
            PrivateObjectStorageErrorCode.SIGNED_URL_FAILED,
          );
        }

        return (
          'https://voice-storage.test.invalid/' +
          encodeURIComponent(
            storageKey,
          ) +
          `?ttl=${expiresInSeconds}`
        );
      },
    );

  const privateObjectStorage:
    PrivateObjectStorage = {
      upload: uploadPrivateObject,
      remove: removePrivateObject,
      createSignedReadUrl,
    };

  const parseVoiceAudioMetadata =
    jest.fn(
      async (
        bytes: Uint8Array,
      ) => {
        const marker =
          Buffer.from(bytes)
            .toString('utf8');

        if (
          marker ===
          'malformed-audio'
        ) {
          throw new Error(
            'Simulated malformed audio.',
          );
        }

        let container =
          'EBML/webm';

        if (
          marker ===
          'valid-ogg'
        ) {
          container = 'Ogg';
        }

        if (
          marker ===
          'valid-mp4'
        ) {
          container =
            'M4A/isom/iso2/mp41';
        }

        const duration =
          marker ===
          'too-long-audio'
            ? 60.001
            : 1.25;

        return {
          format: {
            container,
            duration,
            codec: 'Opus',
            numberOfChannels: 1,
            sampleRate: 48000,
          },
        };
      },
    ) as jest.MockedFunction<
      ParseVoiceAudioMetadata
    >;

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
        .overrideProvider(
          PrivateObjectStorage,
        )
        .useValue(
          privateObjectStorage,
        )
        .overrideProvider(
          VOICE_AUDIO_METADATA_PARSER,
        )
        .useValue(
          parseVoiceAudioMetadata,
        )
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
    uploadedVoiceObjects.clear();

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

    await dataSource.query(
      `
        INSERT INTO responder_profiles (
          user_id,
          availability
        )
        VALUES
          ($1, 'AVAILABLE'),
          ($2, 'AVAILABLE')
      `,
      [
        responderAUserId,
        responderBUserId,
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

  function postVoice(
    token: string,
    incidentId: string,
    clientMessageId: string,
    bytes: Buffer =
      Buffer.from(
        'valid-webm',
      ),
    contentType =
      'audio/webm',
  ) {
    return request(
      app.getHttpServer(),
    )
      .post(
        `${messagePath(incidentId)}/voice`,
      )
      .set(
        'Authorization',
        `Bearer ${token}`,
      )
      .field(
        'clientMessageId',
        clientMessageId,
      )
      .attach(
        'file',
        bytes,
        {
          filename:
            'incident-recording.webm',
          contentType,
        },
      );
  }

  function requestVoicePlayback(
    token: string,
    incidentId: string,
    messageId: string,
  ) {
    return request(
      app.getHttpServer(),
    )
      .post(
        `${messagePath(incidentId)}/${messageId}/voice-playback`,
      )
      .set(
        'Authorization',
        `Bearer ${token}`,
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

  interface VoiceAttachmentRow {
    id: string;
    incidentId: string;
    uploaderUserId: string;
    storageKey: string;
    mediaType: string;
    mimeType: string;
    sizeBytes: string;
    durationMs: number | null;
    contentSha256: string | null;
    deletedAt: Date | null;
  }

  async function getVoiceAttachmentRows(
    incidentId: string,
  ): Promise<VoiceAttachmentRow[]> {
    return dataSource.query<
      VoiceAttachmentRow[]
    >(
      `
        SELECT
          id,
          incident_id AS "incidentId",
          uploader_user_id AS "uploaderUserId",
          storage_key AS "storageKey",
          media_type AS "mediaType",
          mime_type AS "mimeType",
          size_bytes::text AS "sizeBytes",
          duration_ms AS "durationMs",
          content_sha256 AS "contentSha256",
          deleted_at AS "deletedAt"
        FROM incident_attachments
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

  it('Stage 10B voice upload persists private metadata without exposing storage internals', async () => {
    const incidentId =
      await createSos();

    const bytes =
      Buffer.from(
        'valid-webm',
      );

    const created =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
        bytes,
      ).expect(201);

    expect(created.body)
      .toMatchObject({
        created: true,
        message: {
          incidentId,
          senderUserId:
            touristAUserId,
          senderRole:
            UserRole.TOURIST,
          clientMessageId:
            messageIdA,
          type: 'VOICE',
          textContent: null,
          attachment: {
            mediaType: 'VOICE',
            mimeType:
              'audio/webm',
            sizeBytes:
              String(
                bytes.length,
              ),
            durationMs: 1250,
          },
        },
      });

    expect(
      created.body.message
        .attachment,
    ).not.toHaveProperty(
      'storageKey',
    );

    expect(
      created.body.message
        .attachment,
    ).not.toHaveProperty(
      'contentSha256',
    );

    expect(
      created.body.message,
    ).not.toHaveProperty(
      'playbackUrl',
    );

    const attachments =
      await getVoiceAttachmentRows(
        incidentId,
      );

    expect(attachments)
      .toHaveLength(1);

    const attachment =
      attachments[0];

    expect(attachment)
      .toMatchObject({
        incidentId,
        uploaderUserId:
          touristAUserId,
        mediaType: 'VOICE',
        mimeType:
          'audio/webm',
        sizeBytes:
          String(
            bytes.length,
          ),
        durationMs: 1250,
        deletedAt: null,
      });

    expect(
      attachment.storageKey,
    ).toMatch(
      /^voice\/[0-9a-f-]{36}\.webm$/i,
    );

    expect(
      attachment.contentSha256,
    ).toBe(
      createHash('sha256')
        .update(bytes)
        .digest('hex'),
    );

    expect(
      uploadedVoiceObjects.get(
        attachment.storageKey,
      ),
    ).toEqual({
      contentType:
        'audio/webm',
      bytes,
    });

    const history =
      await listMessages(
        touristAToken,
        incidentId,
      ).expect(200);

    expect(
      history.body.messages,
    ).toHaveLength(1);

    expect(
      history.body.messages[0]
        .attachment,
    ).not.toHaveProperty(
      'storageKey',
    );

    expect(
      history.body.messages[0]
        .attachment,
    ).not.toHaveProperty(
      'contentSha256',
    );

    expect(
      createSignedReadUrl,
    ).not.toHaveBeenCalled();

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed, mismatched, unsupported, missing, oversized, and over-duration voice uploads', async () => {
    const incidentId =
      await createSos();

    await postVoice(
      touristAToken,
      incidentId,
      messageIdA,
      Buffer.from(
        'valid-webm',
      ),
      'audio/mpeg',
    ).expect(400);

    await postVoice(
      touristAToken,
      incidentId,
      messageIdB,
      Buffer.from(
        'malformed-audio',
      ),
    ).expect(400);

    await postVoice(
      touristAToken,
      incidentId,
      messageIdC,
      Buffer.from(
        'valid-webm',
      ),
      'audio/ogg',
    ).expect(400);

    await postVoice(
      touristAToken,
      incidentId,
      messageIdD,
      Buffer.from(
        'too-long-audio',
      ),
    ).expect(400);

    await request(
      app.getHttpServer(),
    )
      .post(
        `${messagePath(incidentId)}/voice`,
      )
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .field(
        'clientMessageId',
        messageIdE,
      )
      .expect(400);

    await postVoice(
      touristAToken,
      incidentId,
      messageIdF,
      Buffer.alloc(
        MAX_VOICE_INCIDENT_MEDIA_BYTES +
          1,
        0x61,
      ),
    ).expect(413);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(0);

    expect(
      await getVoiceAttachmentRows(
        incidentId,
      ),
    ).toHaveLength(0);

    expect(
      uploadPrivateObject,
    ).not.toHaveBeenCalled();

    expect(
      publishIncidentMessageCreated,
    ).not.toHaveBeenCalled();
  });

  it('allows the owning Tourist and authorized SOC roles to create voice messages while excluding other tourists and responders', async () => {
    const incidentId =
      await createSos();

    await postVoice(
      touristBToken,
      incidentId,
      messageIdA,
    ).expect(404);

    const touristVoice =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
      ).expect(201);

    expect(
      touristVoice.body.message,
    ).toMatchObject({
      senderUserId:
        touristAUserId,
      senderRole:
        UserRole.TOURIST,
      type: 'VOICE',
    });

    const operatorVoice =
      await postVoice(
        operatorToken,
        incidentId,
        messageIdB,
      ).expect(201);

    expect(
      operatorVoice.body.message,
    ).toMatchObject({
      senderUserId:
        operatorUserId,
      senderRole:
        UserRole.SOC_OPERATOR,
      type: 'VOICE',
    });

    const supervisorVoice =
      await postVoice(
        supervisorToken,
        incidentId,
        messageIdC,
      ).expect(201);

    expect(
      supervisorVoice.body.message,
    ).toMatchObject({
      senderUserId:
        supervisorUserId,
      senderRole:
        UserRole.SOC_SUPERVISOR,
      type: 'VOICE',
    });

    await postVoice(
      responderAToken,
      incidentId,
      messageIdD,
    ).expect(403);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(3);

    expect(
      await getVoiceAttachmentRows(
        incidentId,
      ),
    ).toHaveLength(3);

    expect(
      uploadPrivateObject,
    ).toHaveBeenCalledTimes(3);

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledTimes(3);
  });

  it('makes voice retries idempotent by byte hash and rejects conflicting clientMessageId reuse', async () => {
    const incidentId =
      await createSos();

    const bytes =
      Buffer.from(
        'valid-webm',
      );

    const first =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
        bytes,
      ).expect(201);

    expect(
      first.body.created,
    ).toBe(true);

    const retry =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
        bytes,
      ).expect(201);

    expect(
      retry.body.created,
    ).toBe(false);

    expect(
      retry.body.message.id,
    ).toBe(
      first.body.message.id,
    );

    await postVoice(
      touristAToken,
      incidentId,
      messageIdA,
      Buffer.from(
        'different-webm',
      ),
    ).expect(409);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(1);

    expect(
      await getVoiceAttachmentRows(
        incidentId,
      ),
    ).toHaveLength(1);

    expect(
      uploadPrivateObject,
    ).toHaveBeenCalledTimes(1);

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledTimes(1);
  });

  it('allows resolved voice communication, keeps a persisted retry idempotent after closure, and rejects a new closed-incident voice note', async () => {
    const incidentId =
      await createSos();

    await resolveIncident(
      incidentId,
    );

    const bytes =
      Buffer.from(
        'valid-webm',
      );

    const first =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
        bytes,
      ).expect(201);

    expect(
      first.body.created,
    ).toBe(true);

    await closeResolvedIncident(
      incidentId,
    );

    const retry =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
        bytes,
      ).expect(201);

    expect(
      retry.body.created,
    ).toBe(false);

    expect(
      retry.body.message.id,
    ).toBe(
      first.body.message.id,
    );

    await postVoice(
      touristAToken,
      incidentId,
      messageIdB,
      Buffer.from(
        'new-closed-webm',
      ),
    ).expect(409);

    expect(
      await getVoiceAttachmentRows(
        incidentId,
      ),
    ).toHaveLength(1);

    expect(
      uploadPrivateObject,
    ).toHaveBeenCalledTimes(1);

    expect(
      publishIncidentMessageCreated,
    ).toHaveBeenCalledTimes(1);
  });

  it('does not persist or publish voice metadata when private storage upload fails', async () => {
    const incidentId =
      await createSos();

    uploadPrivateObject
      .mockRejectedValueOnce(
        new PrivateObjectStorageError(
          PrivateObjectStorageErrorCode.UPLOAD_FAILED,
        ),
      );

    await postVoice(
      touristAToken,
      incidentId,
      messageIdA,
    ).expect(503);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(0);

    expect(
      await getVoiceAttachmentRows(
        incidentId,
      ),
    ).toHaveLength(0);

    expect(
      publishIncidentMessageCreated,
    ).not.toHaveBeenCalled();

    expect(
      uploadedVoiceObjects,
    ).toHaveProperty(
      'size',
      0,
    );
  });

  it('best-effort removes an uploaded voice object when database persistence fails', async () => {
    const incidentId =
      await createSos();

    const transactionSpy =
      jest.spyOn(
        dataSource,
        'transaction',
      );

    transactionSpy
      .mockRejectedValueOnce(
        new Error(
          'Simulated voice metadata persistence failure.',
        ),
      );

    try {
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
      ).expect(500);
    } finally {
      transactionSpy.mockRestore();
    }

    expect(
      uploadPrivateObject,
    ).toHaveBeenCalledTimes(1);

    expect(
      removePrivateObject,
    ).toHaveBeenCalledTimes(1);

    expect(
      uploadedVoiceObjects.size,
    ).toBe(0);

    expect(
      await getMessageRows(
        incidentId,
      ),
    ).toHaveLength(0);

    expect(
      await getVoiceAttachmentRows(
        incidentId,
      ),
    ).toHaveLength(0);

    expect(
      publishIncidentMessageCreated,
    ).not.toHaveBeenCalled();
  });

  it('authorizes short-lived voice playback without exposing a public object path', async () => {
    const incidentId =
      await createSos();

    const created =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
      ).expect(201);

    const attachments =
      await getVoiceAttachmentRows(
        incidentId,
      );

    expect(attachments)
      .toHaveLength(1);

    const playback =
      await requestVoicePlayback(
        operatorToken,
        incidentId,
        created.body.message.id,
      ).expect(201);

    expect(
      playback.headers[
        'cache-control'
      ],
    ).toBe('no-store');

    expect(
      playback.body.url,
    ).toMatch(
      /^https:\/\/voice-storage\.test\.invalid\//,
    );

    expect(
      Date.parse(
        playback.body.expiresAt,
      ),
    ).toBeGreaterThan(
      Date.now(),
    );

    expect(
      createSignedReadUrl,
    ).toHaveBeenCalledWith(
      attachments[0].storageKey,
      120,
    );

    await requestVoicePlayback(
      touristBToken,
      incidentId,
      created.body.message.id,
    ).expect(404);

    await requestVoicePlayback(
      responderAToken,
      incidentId,
      created.body.message.id,
    ).expect(403);

    const text =
      await createText(
        operatorToken,
        incidentId,
        messageIdB,
        'A text message has no voice playback.',
      ).expect(201);

    await requestVoicePlayback(
      operatorToken,
      incidentId,
      text.body.message.id,
    ).expect(404);

    expect(
      createSignedReadUrl,
    ).toHaveBeenCalledTimes(1);
  });

  it('refuses playback when the linked voice attachment belongs to a different incident', async () => {
    const incidentA =
      await createSos();

    const incidentBResponse =
      await request(
        app.getHttpServer(),
      )
        .post('/api/v1/sos')
        .set(
          'Authorization',
          `Bearer ${touristBToken}`,
        )
        .send({
          clientRequestId:
            '87000000-0000-4000-8000-000000000002',
        })
        .expect(200);

    const incidentB =
      incidentBResponse.body
        .incident.id as string;

    const bytes =
      Buffer.from(
        'cross-incident-voice',
      );

    const contentSha256 =
      createHash('sha256')
        .update(bytes)
        .digest('hex');

    const attachmentRows =
      await dataSource.query<
        { id: string }[]
      >(
        `
          INSERT INTO incident_attachments (
            incident_id,
            uploader_user_id,
            storage_key,
            content_sha256,
            media_type,
            mime_type,
            size_bytes,
            duration_ms
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            'VOICE',
            'audio/webm',
            $5,
            1250
          )
          RETURNING id
        `,
        [
          incidentA,
          touristAUserId,
          'voice/cross-incident-defense.webm',
          contentSha256,
          String(
            bytes.byteLength,
          ),
        ],
      );

    const messageRows =
      await dataSource.query<
        { id: string }[]
      >(
        `
          INSERT INTO incident_messages (
            incident_id,
            sender_user_id,
            client_message_id,
            type,
            text_content,
            attachment_id
          )
          VALUES (
            $1,
            $2,
            $3,
            'VOICE',
            NULL,
            $4
          )
          RETURNING id
        `,
        [
          incidentB,
          touristBUserId,
          messageIdA,
          attachmentRows[0].id,
        ],
      );

    await requestVoicePlayback(
      operatorToken,
      incidentB,
      messageRows[0].id,
    ).expect(404);

    expect(
      createSignedReadUrl,
    ).not.toHaveBeenCalled();
  });

  it('returns a controlled failure when authorized voice playback storage is unavailable', async () => {
    const incidentId =
      await createSos();

    const created =
      await postVoice(
        touristAToken,
        incidentId,
        messageIdA,
      ).expect(201);

    createSignedReadUrl
      .mockRejectedValueOnce(
        new PrivateObjectStorageError(
          PrivateObjectStorageErrorCode.SIGNED_URL_FAILED,
        ),
      );

    await requestVoicePlayback(
      touristAToken,
      incidentId,
      created.body.message.id,
    ).expect(503);
  });

});
