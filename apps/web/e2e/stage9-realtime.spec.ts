import {
  createServer,
  type Server as HttpServer,
} from 'node:http';
import {
  expect,
  test,
  type Page,
  type Route,
} from '@playwright/test';
import {
  Server as SocketIoServer,
} from 'socket.io';

const harnessPath =
  '/playwright-soc-realtime';

const realtimePort = 3109;

const realtimeToken =
  'stage9-soc-playwright-token';

const incidentId =
  '94000000-0000-4000-8000-000000000001';

const touristUserId =
  '94000000-0000-4000-8000-000000000002';

const operatorUserId =
  '94000000-0000-4000-8000-000000000003';

const createdAt =
  '2026-09-08T12:00:00.000Z';

const corsHeaders = {
  'Access-Control-Allow-Origin':
    'http://localhost:3000',
  'Access-Control-Allow-Headers':
    'authorization,content-type',
  'Access-Control-Allow-Methods':
    'GET,POST,OPTIONS',
};

type TestStatus =
  | 'REPORTED'
  | 'ACKNOWLEDGED'
  | 'TRIAGED';

interface TestSocIncident {
  id: string;
  clientRequestId: string;
  incidentType: 'SOS';
  status: TestStatus;
  location: null;
  acknowledgement:
    | {
        acknowledgedAt: string;
        acknowledgedByUserId: string;
      }
    | null;
  createdAt: string;
  updatedAt: string;
  touristUserId: string;
  priority: {
    computedPriority: 'UNKNOWN';
    effectivePriority: 'UNKNOWN';
    reasons: Array<{
      code: string;
      message: string;
      riskZoneId: null;
      riskZoneName: null;
      riskZoneSeverity: null;
    }>;
    signals: Array<Record<string, unknown>>;
    rulesetVersion: 'STAGE11_V1';
    evaluatedAt: string;
    override: null;
  };
  assignment: null;
  resolvedAt: null;
  closedAt: null;
  allowedNextActions:
    Array<
      | 'ACKNOWLEDGE'
      | 'TRIAGE'
      | 'ASSIGN'
    >;
}

function makeIncident(
  status: TestStatus,
): TestSocIncident {
  const acknowledged =
    status !== 'REPORTED';

  return {
    id: incidentId,
    clientRequestId:
      '94000000-0000-4000-8000-000000000004',
    incidentType: 'SOS',
    status,
    location: null,
    acknowledgement:
      acknowledged
        ? {
            acknowledgedAt:
              '2026-09-08T12:01:00.000Z',
            acknowledgedByUserId:
              operatorUserId,
          }
        : null,
    createdAt,
    updatedAt:
      status === 'REPORTED'
        ? createdAt
        : status ===
            'ACKNOWLEDGED'
          ? '2026-09-08T12:01:00.000Z'
          : '2026-09-08T12:02:00.000Z',
    touristUserId,
    priority: {
      computedPriority: 'UNKNOWN',
      effectivePriority: 'UNKNOWN',
      reasons: [{
        code: 'NO_USABLE_LOCATION',
        message: 'The incident does not have a usable location for deterministic geographic priority evaluation.',
        riskZoneId: null,
        riskZoneName: null,
        riskZoneSeverity: null,
      }],
      signals: [],
      rulesetVersion: 'STAGE11_V1',
      evaluatedAt: createdAt,
      override: null,
    },
    assignment: null,
    resolvedAt: null,
    closedAt: null,
    allowedNextActions:
      status === 'REPORTED'
        ? ['ACKNOWLEDGE']
        : status ===
            'ACKNOWLEDGED'
          ? ['TRIAGE']
          : ['ASSIGN'],
  };
}

async function fulfillOptions(
  route: Route,
): Promise<boolean> {
  if (
    route.request().method() !==
    'OPTIONS'
  ) {
    return false;
  }

  await route.fulfill({
    status: 204,
    headers: corsHeaders,
  });

  return true;
}

async function mockIncidentQueue(
  page: Page,
  getIncident:
    () => TestSocIncident,
  onFetch: () => void,
) {
  await page.route(
    '**/api/v1/soc/incidents',
    async (route) => {
      if (
        await fulfillOptions(route)
      ) {
        return;
      }

      if (
        route.request().method() !==
        'GET'
      ) {
        await route.abort();
        return;
      }

      onFetch();

      await route.fulfill({
        status: 200,
        contentType:
          'application/json',
        headers: corsHeaders,
        body: JSON.stringify([
          getIncident(),
        ]),
      });
    },
  );
}

test.describe(
  'Stage 9 authenticated realtime browser behavior',
  () => {
    let httpServer: HttpServer;
    let realtimeServer:
      SocketIoServer;

    let connectionCount = 0;

    const handshakeTokens:
      unknown[] = [];

    test.beforeAll(
      async () => {
        httpServer =
          createServer();

        realtimeServer =
          new SocketIoServer(
            httpServer,
            {
              cors: {
                origin:
                  'http://localhost:3000',
                methods: [
                  'GET',
                  'POST',
                ],
              },
            },
          );

        realtimeServer.use(
          (
            socket,
            next,
          ) => {
            const token =
              socket.handshake
                .auth
                ?.accessToken;

            handshakeTokens.push(
              token,
            );

            if (
              token !==
              realtimeToken
            ) {
              next(
                new Error(
                  'Synthetic realtime authentication failure.',
                ),
              );
              return;
            }

            next();
          },
        );

        realtimeServer.on(
          'connection',
          () => {
            connectionCount += 1;
          },
        );

        await new Promise<void>(
          (
            resolve,
            reject,
          ) => {
            const handleError =
              (error: Error) => {
                reject(error);
              };

            httpServer.once(
              'error',
              handleError,
            );

            httpServer.listen(
              realtimePort,
              '127.0.0.1',
              () => {
                httpServer.off(
                  'error',
                  handleError,
                );
                resolve();
              },
            );
          },
        );
      },
    );

    test.afterAll(
      async () => {
        await new Promise<void>(
          (resolve) => {
            realtimeServer.close(
              () => {
                resolve();
              },
            );
          },
        );

        if (
          httpServer.listening
        ) {
          await new Promise<void>(
            (
              resolve,
              reject,
            ) => {
              httpServer.close(
                (error) => {
                  if (error) {
                    reject(error);
                    return;
                  }

                  resolve();
                },
              );
            },
          );
        }
      },
    );

    test(
      'socket invalidation and reauthentication refetch authoritative HTTP state',
      async ({ page }) => {
        let canonicalIncident =
          makeIncident(
            'REPORTED',
          );

        let fetchCount = 0;

        await mockIncidentQueue(
          page,
          () =>
            canonicalIncident,
          () => {
            fetchCount += 1;
          },
        );

        await page.goto(
          harnessPath,
        );

        const statusBadge =
          page.locator(
            '.incident-status',
          );

        await expect(
          statusBadge,
        ).toContainText(
          /received/i,
        );

        await expect.poll(
          () =>
            connectionCount,
        ).toBeGreaterThanOrEqual(
          1,
        );

        const initialFetchCount =
          fetchCount;

        canonicalIncident =
          makeIncident(
            'ACKNOWLEDGED',
          );

        /*
         * Deliberately include an untrusted fake status.
         * The browser must ignore it and refetch the
         * canonical HTTP representation instead.
         */
        realtimeServer.emit(
          'soc:incident-changed',
          {
            incidentId,
            reason:
              'LIFECYCLE_CHANGED',
            occurredAt:
              new Date()
                .toISOString(),
            status: 'CLOSED',
          },
        );

        await expect(
          statusBadge,
        ).toContainText(
          /acknowledged/i,
        );

        await expect(
          statusBadge,
        ).not.toContainText(
          /closed/i,
        );

        await expect.poll(
          () => fetchCount,
        ).toBeGreaterThan(
          initialFetchCount,
        );

        const afterInvalidationFetchCount =
          fetchCount;

        canonicalIncident =
          makeIncident(
            'TRIAGED',
          );

        const connectedSockets =
          [
            ...realtimeServer
              .sockets
              .sockets
              .values(),
          ];

        expect(
          connectedSockets.length,
        ).toBeGreaterThan(0);

        for (
          const socket of
          connectedSockets
        ) {
          socket.emit(
            'realtime:reauthenticate',
            {
              reason:
                'ACCESS_TOKEN_EXPIRED',
            },
          );
        }

        await new Promise(
          (resolve) => {
            setTimeout(
              resolve,
              100,
            );
          },
        );

        for (
          const socket of
          connectedSockets
        ) {
          socket.disconnect(
            true,
          );
        }

        await expect.poll(
          () =>
            connectionCount,
          {
            timeout: 5_000,
          },
        ).toBeGreaterThanOrEqual(
          2,
        );

        await expect.poll(
          () => fetchCount,
          {
            timeout: 5_000,
          },
        ).toBeGreaterThan(
          afterInvalidationFetchCount,
        );

        await expect(
          statusBadge,
        ).toContainText(
          /triaged/i,
        );

        /*
         * Also exercise an ordinary transport interruption.
         * Unlike an intentional server disconnect, this should
         * use Socket.IO's normal automatic reconnection path.
         */
        const beforeTransportReconnectCount =
          connectionCount;

        const beforeTransportRefetchCount =
          fetchCount;

        const transportSockets =
          [
            ...realtimeServer
              .sockets
              .sockets
              .values(),
          ];

        expect(
          transportSockets.length,
        ).toBeGreaterThan(0);

        const transportSocket =
          transportSockets[0];

        if (!transportSocket) {
          throw new Error(
            'Expected a connected realtime socket before transport interruption.',
          );
        }

        transportSocket.client.conn.close();

        await expect.poll(
          () => connectionCount,
          {
            timeout: 10_000,
          },
        ).toBeGreaterThan(
          beforeTransportReconnectCount,
        );

        await expect.poll(
          () => fetchCount,
          {
            timeout: 10_000,
          },
        ).toBeGreaterThan(
          beforeTransportRefetchCount,
        );

        await expect(
          statusBadge,
        ).toContainText(
          /triaged/i,
        );

        expect(
          handshakeTokens.length,
        ).toBeGreaterThanOrEqual(
          3,
        );

        expect(
          handshakeTokens.every(
            (token) =>
              token ===
              realtimeToken,
          ),
        ).toBe(true);
      },
    );
  },
);
