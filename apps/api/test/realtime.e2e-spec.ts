import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import {
  io,
  type Socket,
} from 'socket.io-client';
import { DataSource } from 'typeorm';
import {
  UserRole,
  UserStatus,
} from '../src/accounts/account.enums';
import {
  AUTH_PROVIDER,
} from '../src/auth/auth.constants';
import type {
  AuthProvider,
  VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-app';
import { ConfiguredSocketIoAdapter } from '../src/realtime/configured-socket-io.adapter';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import type {
  IncidentSubscriptionResult,
  RealtimeIncidentInvalidation,
} from '../src/realtime/realtime.types';

const touristAUserId =
  '89000000-0000-4000-8000-000000000001';
const touristAAuthUserId =
  '89000000-0000-4000-8000-000000000002';

const touristBUserId =
  '89000000-0000-4000-8000-000000000003';
const touristBAuthUserId =
  '89000000-0000-4000-8000-000000000004';

const socUserId =
  '89000000-0000-4000-8000-000000000005';
const socAuthUserId =
  '89000000-0000-4000-8000-000000000006';

const responderAUserId =
  '89000000-0000-4000-8000-000000000007';
const responderAAuthUserId =
  '89000000-0000-4000-8000-000000000008';

const responderBUserId =
  '89000000-0000-4000-8000-000000000009';
const responderBAuthUserId =
  '89000000-0000-4000-8000-000000000010';

const disabledUserId =
  '89000000-0000-4000-8000-000000000011';
const disabledAuthUserId =
  '89000000-0000-4000-8000-000000000012';

const incidentAId =
  '89100000-0000-4000-8000-000000000001';
const incidentBId =
  '89100000-0000-4000-8000-000000000002';
const assignedIncidentId =
  '89100000-0000-4000-8000-000000000003';

const touristAToken = 'realtime-tourist-a';
const touristBToken = 'realtime-tourist-b';
const socToken = 'realtime-soc';
const responderAToken = 'realtime-responder-a';
const responderBToken = 'realtime-responder-b';
const disabledToken = 'realtime-disabled';
const expiredToken = 'realtime-expired';
const shortToken = 'realtime-short';

describe('Authenticated realtime (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let gateway: RealtimeGateway;
  let serverUrl: string;

  const authUsers = new Map<
    string,
    string
  >([
    [
      touristAToken,
      touristAAuthUserId,
    ],
    [
      touristBToken,
      touristBAuthUserId,
    ],
    [
      socToken,
      socAuthUserId,
    ],
    [
      responderAToken,
      responderAAuthUserId,
    ],
    [
      responderBToken,
      responderBAuthUserId,
    ],
    [
      disabledToken,
      disabledAuthUserId,
    ],
  ]);

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        if (accessToken === expiredToken) {
          return {
            authUserId:
              touristAAuthUserId,
            email: null,
            authenticationMethods: [],
            expiresAtEpochSeconds:
              Math.floor(
                Date.now() / 1000,
              ) - 5,
          };
        }

        if (accessToken === shortToken) {
          return {
            authUserId:
              touristAAuthUserId,
            email: null,
            authenticationMethods: [],
            expiresAtEpochSeconds:
              Math.floor(
                Date.now() / 1000,
              ) + 2,
          };
        }

        const authUserId =
          authUsers.get(accessToken);

        if (!authUserId) {
          throw new Error(
            'Synthetic invalid realtime token.',
          );
        }

        return {
          authUserId,
          email: null,
          authenticationMethods: [],
          expiresAtEpochSeconds:
            Math.floor(
              Date.now() / 1000,
            ) + 3600,
        };
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(
          AUTH_PROVIDER,
        )
        .useValue(authProvider)
        .compile();

    app =
      moduleFixture
        .createNestApplication();

    app.useWebSocketAdapter(
      new ConfiguredSocketIoAdapter(
        app,
        'http://localhost:3000',
      ),
    );

    configureApplication(app);

    await app.listen(
      0,
      '127.0.0.1',
    );

    const address =
      app
        .getHttpServer()
        .address() as AddressInfo;

    serverUrl =
      `http://127.0.0.1:${address.port}`;

    dataSource =
      app.get(DataSource);

    gateway =
      app.get(RealtimeGateway);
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
      socUserId,
      socAuthUserId,
      UserRole.SOC_OPERATOR,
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

    await insertApplicationUser(
      disabledUserId,
      disabledAuthUserId,
      UserRole.TOURIST,
      UserStatus.DISABLED,
    );

    await insertReportedIncident(
      incidentAId,
      touristAUserId,
      '89200000-0000-4000-8000-000000000001',
    );

    await insertReportedIncident(
      incidentBId,
      touristBUserId,
      '89200000-0000-4000-8000-000000000002',
    );

    await insertAssignedIncident();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects missing, invalid, expired, and inactive-account handshakes with a generic error',
    async () => {
      const cases: Array<
        Record<string, unknown>
      > = [
        {},
        {
          accessToken:
            'invalid-realtime-token',
        },
        {
          accessToken:
            expiredToken,
        },
        {
          accessToken:
            disabledToken,
        },
      ];

      for (const auth of cases) {
        const socket =
          createClient(auth);

        const error =
          await expectConnectError(
            socket,
          );

        expect(error.message)
          .toBe(
            'Realtime authentication failed.',
          );

        socket.close();
      }
    },
  );

  it('ignores forged user and role claims and authorizes a tourist only for owned incidents',
    async () => {
      const socket =
        await connectClient({
          accessToken:
            touristAToken,
          userId: socUserId,
          role:
            UserRole.SOC_SUPERVISOR,
        });

      try {
        await expect(
          emitWithAck(
            socket,
            'incident:subscribe',
            {
              incidentId:
                incidentAId,
            },
          ),
        ).resolves.toEqual({
          ok: true,
          incidentId:
            incidentAId,
        });

        await expect(
          emitWithAck(
            socket,
            'incident:subscribe',
            {
              incidentId:
                incidentBId,
            },
          ),
        ).resolves.toEqual({
          ok: false,
          code: 'FORBIDDEN',
        });

        await expect(
          emitWithAck(
            socket,
            'incident:subscribe',
            {
              incidentId:
                'not-a-uuid',
            },
          ),
        ).resolves.toEqual({
          ok: false,
          code:
            'INVALID_PAYLOAD',
        });
      } finally {
        socket.close();
      }
    },
  );

  it('allows SOC users to subscribe to any existing incident',
    async () => {
      const socket =
        await connectClient({
          accessToken: socToken,
        });

      try {
        await expect(
          emitWithAck(
            socket,
            'incident:subscribe',
            {
              incidentId:
                incidentAId,
            },
          ),
        ).resolves.toEqual({
          ok: true,
          incidentId:
            incidentAId,
        });

        await expect(
          emitWithAck(
            socket,
            'incident:subscribe',
            {
              incidentId:
                incidentBId,
            },
          ),
        ).resolves.toEqual({
          ok: true,
          incidentId:
            incidentBId,
        });
      } finally {
        socket.close();
      }
    },
  );

  it('re-reads application role and status on a new authorization session',
    async () => {
      const initialSocket =
        await connectClient({
          accessToken: socToken,
        });

      try {
        await expect(
          emitWithAck(
            initialSocket,
            'incident:subscribe',
            {
              incidentId:
                incidentBId,
            },
          ),
        ).resolves.toEqual({
          ok: true,
          incidentId:
            incidentBId,
        });
      } finally {
        initialSocket.close();
      }

      /*
       * The provider identity remains the same, but the
       * authoritative application role changes in PostgreSQL.
       * A new realtime authorization session must therefore
       * use the new role instead of a stale socket principal.
       */
      await dataSource.query(
        `
          UPDATE users
          SET role = $1
          WHERE id = $2
        `,
        [
          UserRole.TOURIST,
          socUserId,
        ],
      );

      const roleChangedSocket =
        await connectClient({
          accessToken: socToken,
        });

      try {
        await expect(
          emitWithAck(
            roleChangedSocket,
            'incident:subscribe',
            {
              incidentId:
                incidentBId,
            },
          ),
        ).resolves.toEqual({
          ok: false,
          code: 'FORBIDDEN',
        });
      } finally {
        roleChangedSocket.close();
      }

      /*
       * Disabling the same application account must make
       * the next handshake fail even though the synthetic
       * provider token itself is still valid.
       */
      await dataSource.query(
        `
          UPDATE users
          SET status = $1
          WHERE id = $2
        `,
        [
          UserStatus.DISABLED,
          socUserId,
        ],
      );

      const disabledSocket =
        createClient({
          accessToken: socToken,
        });

      const error =
        await expectConnectError(
          disabledSocket,
        );

      expect(error.message)
        .toBe(
          'Realtime authentication failed.',
        );

      disabledSocket.close();
    },
  );

  it('allows only the persisted assigned responder to subscribe',
    async () => {
      const assignedResponder =
        await connectClient({
          accessToken:
            responderAToken,
        });

      const otherResponder =
        await connectClient({
          accessToken:
            responderBToken,
        });

      try {
        await expect(
          emitWithAck(
            assignedResponder,
            'incident:subscribe',
            {
              incidentId:
                assignedIncidentId,
            },
          ),
        ).resolves.toEqual({
          ok: true,
          incidentId:
            assignedIncidentId,
        });

        await expect(
          emitWithAck(
            otherResponder,
            'incident:subscribe',
            {
              incidentId:
                assignedIncidentId,
            },
          ),
        ).resolves.toEqual({
          ok: false,
          code: 'FORBIDDEN',
        });
      } finally {
        assignedResponder.close();
        otherResponder.close();
      }
    },
  );

  it('supports authorized incident unsubscribe without exposing arbitrary room control',
    async () => {
      const socket =
        await connectClient({
          accessToken:
            touristAToken,
        });

      try {
        await emitWithAck(
          socket,
          'incident:subscribe',
          {
            incidentId:
              incidentAId,
          },
        );

        await expect(
          emitWithAck(
            socket,
            'incident:unsubscribe',
            {
              incidentId:
                incidentAId,
            },
          ),
        ).resolves.toEqual({
          ok: true,
          incidentId:
            incidentAId,
        });
      } finally {
        socket.close();
      }
    },
  );

  it('routes minimal invalidations to SOC, owner, assigned responder, and authorized incident rooms only',
    async () => {
      const touristA =
        await connectClient({
          accessToken:
            touristAToken,
        });

      const touristB =
        await connectClient({
          accessToken:
            touristBToken,
        });

      const soc =
        await connectClient({
          accessToken:
            socToken,
        });

      const responder =
        await connectClient({
          accessToken:
            responderAToken,
        });

      try {
        await emitWithAck(
          touristA,
          'incident:subscribe',
          {
            incidentId:
              assignedIncidentId,
          },
        );

        const event:
          RealtimeIncidentInvalidation = {
            incidentId:
              assignedIncidentId,
            reason:
              'LIFECYCLE_CHANGED',
            occurredAt:
              new Date().toISOString(),
          };

        const ownerEvent =
          waitForEvent<
            RealtimeIncidentInvalidation
          >(
            touristA,
            'user:incident-changed',
          );

        const socEvent =
          waitForEvent<
            RealtimeIncidentInvalidation
          >(
            soc,
            'soc:incident-changed',
          );

        const responderEvent =
          waitForEvent<
            RealtimeIncidentInvalidation
          >(
            responder,
            'user:incident-changed',
          );

        const incidentEvent =
          waitForEvent<
            RealtimeIncidentInvalidation
          >(
            touristA,
            'incident:changed',
          );

        const unrelatedUserEvent =
          expectNoEvent(
            touristB,
            'user:incident-changed',
            200,
          );

        gateway
          .publishIncidentInvalidation(
            event,
            {
              touristUserId:
                touristAUserId,
              assignedResponderUserId:
                responderAUserId,
            },
          );

        await expect(ownerEvent)
          .resolves.toEqual(event);

        await expect(socEvent)
          .resolves.toEqual(event);

        await expect(responderEvent)
          .resolves.toEqual(event);

        await expect(incidentEvent)
          .resolves.toEqual(event);

        await unrelatedUserEvent;
      } finally {
        touristA.close();
        touristB.close();
        soc.close();
        responder.close();
      }
    },
  );

  it('restricts message-created invalidations to the tourist and SOC delivery paths',
    async () => {
      const touristA =
        await connectClient({
          accessToken:
            touristAToken,
        });

      const soc =
        await connectClient({
          accessToken:
            socToken,
        });

      const responder =
        await connectClient({
          accessToken:
            responderAToken,
        });

      try {
        await emitWithAck(
          touristA,
          'incident:subscribe',
          {
            incidentId:
              assignedIncidentId,
          },
        );

        const event:
          RealtimeIncidentInvalidation = {
            incidentId:
              assignedIncidentId,
            reason:
              'MESSAGE_CREATED',
            occurredAt:
              new Date().toISOString(),
          };

        const ownerEvent =
          waitForEvent<
            RealtimeIncidentInvalidation
          >(
            touristA,
            'user:incident-changed',
          );

        const socEvent =
          waitForEvent<
            RealtimeIncidentInvalidation
          >(
            soc,
            'soc:incident-changed',
          );

        const responderEvent =
          expectNoEvent(
            responder,
            'user:incident-changed',
            200,
          );

        const incidentEvent =
          expectNoEvent(
            touristA,
            'incident:changed',
            200,
          );

        gateway
          .publishIncidentInvalidation(
            event,
            {
              touristUserId:
                touristAUserId,
              assignedResponderUserId:
                null,
            },
            {
              includeIncidentRoom:
                false,
            },
          );

        await expect(ownerEvent)
          .resolves.toEqual(event);

        await expect(socEvent)
          .resolves.toEqual(event);

        await responderEvent;
        await incidentEvent;
      } finally {
        touristA.close();
        soc.close();
        responder.close();
      }
    },
  );

  it('disconnects at verified token expiry and asks the client to reauthenticate',
    async () => {
      const socket =
        await connectClient({
          accessToken: shortToken,
        });

      try {
        const reauthenticate =
          waitForEvent<{
            reason: string;
          }>(
            socket,
            'realtime:reauthenticate',
            5000,
          );

        const disconnected =
          waitForEvent<string>(
            socket,
            'disconnect',
            5000,
          );

        await expect(
          reauthenticate,
        ).resolves.toEqual({
          reason:
            'ACCESS_TOKEN_EXPIRED',
        });

        await expect(
          disconnected,
        ).resolves.toEqual(
          expect.any(String),
        );
      } finally {
        socket.close();
      }
    },
    8000,
  );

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

  async function insertReportedIncident(
    id: string,
    touristUserId: string,
    clientRequestId: string,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO incidents (
          id,
          tourist_user_id,
          client_request_id,
          incident_type,
          status
        )
        VALUES (
          $1,
          $2,
          $3,
          'SOS',
          'REPORTED'
        )
      `,
      [
        id,
        touristUserId,
        clientRequestId,
      ],
    );
  }

  async function insertAssignedIncident():
    Promise<void> {
    await dataSource.query(
      `
        INSERT INTO incidents (
          id,
          tourist_user_id,
          client_request_id,
          incident_type,
          status,
          acknowledged_at,
          acknowledged_by_user_id,
          assigned_responder_user_id,
          assigned_at
        )
        VALUES (
          $1,
          $2,
          $3,
          'SOS',
          'ASSIGNED',
          now(),
          $4,
          $5,
          now()
        )
      `,
      [
        assignedIncidentId,
        touristAUserId,
        '89200000-0000-4000-8000-000000000003',
        socUserId,
        responderAUserId,
      ],
    );
  }

  function createClient(
    auth: Record<
      string,
      unknown
    >,
  ): Socket {
    return io(
      serverUrl,
      {
        autoConnect: false,
        reconnection: false,
        transports: [
          'websocket',
        ],
        auth,
      },
    );
  }

  async function connectClient(
    auth: Record<
      string,
      unknown
    >,
  ): Promise<Socket> {
    const socket =
      createClient(auth);

    const connected =
      new Promise<void>(
        (
          resolve,
          reject,
        ) => {
          const timeout =
            setTimeout(
              () => {
                reject(
                  new Error(
                    'Timed out waiting for realtime connection.',
                  ),
                );
              },
              3000,
            );

          socket.once(
            'connect',
            () => {
              clearTimeout(
                timeout,
              );
              resolve();
            },
          );

          socket.once(
            'connect_error',
            (error) => {
              clearTimeout(
                timeout,
              );
              reject(error);
            },
          );
        },
      );

    socket.connect();

    await connected;

    return socket;
  }

  async function expectConnectError(
    socket: Socket,
  ): Promise<Error> {
    const result =
      new Promise<Error>(
        (
          resolve,
          reject,
        ) => {
          const timeout =
            setTimeout(
              () => {
                reject(
                  new Error(
                    'Timed out waiting for realtime connect_error.',
                  ),
                );
              },
              3000,
            );

          socket.once(
            'connect_error',
            (error) => {
              clearTimeout(
                timeout,
              );
              resolve(error);
            },
          );

          socket.once(
            'connect',
            () => {
              clearTimeout(
                timeout,
              );
              reject(
                new Error(
                  'Realtime connection unexpectedly succeeded.',
                ),
              );
            },
          );
        },
      );

    socket.connect();

    return result;
  }

  function emitWithAck(
    socket: Socket,
    event: string,
    payload: unknown,
  ): Promise<
    IncidentSubscriptionResult
  > {
    return new Promise(
      (resolve, reject) => {
        const timeout =
          setTimeout(
            () => {
              reject(
                new Error(
                  `Timed out waiting for ${event} acknowledgement.`,
                ),
              );
            },
            3000,
          );

        socket.emit(
          event,
          payload,
          (
            response:
              IncidentSubscriptionResult,
          ) => {
            clearTimeout(
              timeout,
            );
            resolve(response);
          },
        );
      },
    );
  }

  function waitForEvent<T>(
    socket: Socket,
    event: string,
    timeoutMs = 3000,
  ): Promise<T> {
    return new Promise(
      (resolve, reject) => {
        const timeout =
          setTimeout(
            () => {
              socket.off(
                event,
                handler,
              );

              reject(
                new Error(
                  `Timed out waiting for realtime event ${event}.`,
                ),
              );
            },
            timeoutMs,
          );

        const handler = (
          payload: T,
        ) => {
          clearTimeout(
            timeout,
          );

          resolve(payload);
        };

        socket.once(
          event,
          handler,
        );
      },
    );
  }

  function expectNoEvent(
    socket: Socket,
    event: string,
    timeoutMs: number,
  ): Promise<void> {
    return new Promise(
      (resolve, reject) => {
        const handler = () => {
          clearTimeout(
            timeout,
          );

          reject(
            new Error(
              `Unexpected realtime event ${event}.`,
            ),
          );
        };

        const timeout =
          setTimeout(
            () => {
              socket.off(
                event,
                handler,
              );

              resolve();
            },
            timeoutMs,
          );

        socket.once(
          event,
          handler,
        );
      },
    );
  }
});
