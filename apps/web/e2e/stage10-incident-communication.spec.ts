import {
  expect,
  test,
  type Page,
  type Route,
} from '@playwright/test';

const touristHarnessPath =
  '/playwright-sos';

const socHarnessPath =
  '/playwright-soc-incident';

const touristToken =
  'stage7-tourist-playwright-token';

const socToken =
  'stage7-soc-playwright-token';

const incidentId =
  '91000000-0000-4000-8000-000000000001';

const touristUserId =
  '92000000-0000-4000-8000-000000000001';

const operatorUserId =
  '92000000-0000-4000-8000-000000000002';

const responderUserId =
  '92000000-0000-4000-8000-000000000004';

const reportedAt =
  '2026-09-10T00:10:00.000Z';

const messageAt =
  '2026-09-10T00:15:00.000Z';

const corsHeaders = {
  'Access-Control-Allow-Origin':
    'http://localhost:3000',
  'Access-Control-Allow-Headers':
    'authorization,content-type',
  'Access-Control-Allow-Methods':
    'GET,POST,OPTIONS',
};

type TestIncidentStatus =
  | 'REPORTED'
  | 'ACKNOWLEDGED'
  | 'TRIAGED'
  | 'ASSIGNED'
  | 'RESPONDING'
  | 'RESOLVED'
  | 'CLOSED';

interface TestIncident {
  id: string;
  clientRequestId: string;
  incidentType: 'SOS';
  status: TestIncidentStatus;
  location: null;
  acknowledgement:
    | {
        acknowledgedAt: string;
        acknowledgedByUserId: string;
      }
    | null;
  createdAt: string;
  updatedAt: string;
}

interface TestSocIncident
  extends TestIncident {
  touristUserId: string;
  assignment:
    | {
        responderUserId: string;
        assignedAt: string;
      }
    | null;
  resolvedAt: string | null;
  closedAt: string | null;
  allowedNextActions: string[];
  timeline: Array<{
    id: string;
    actorUserId: string;
    previousStatus:
      | TestIncidentStatus
      | null;
    newStatus: TestIncidentStatus;
    note: string | null;
    createdAt: string;
  }>;
}

interface TestMessage {
  id: string;
  incidentId: string;
  senderUserId: string;
  senderRole:
    | 'TOURIST'
    | 'SOC_OPERATOR'
    | 'SOC_SUPERVISOR';
  clientMessageId: string | null;
  type: 'TEXT';
  textContent: string;
  attachment: null;
  createdAt: string;
}

interface SubmittedMessage {
  clientMessageId: string;
  type: 'TEXT';
  text: string;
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

async function fulfillJson(
  route: Route,
  body: unknown,
  status = 200,
) {
  await route.fulfill({
    status,
    contentType:
      'application/json',
    headers: corsHeaders,
    body: JSON.stringify(body),
  });
}

function makeTouristIncident(
  status:
    TestIncidentStatus =
      'ACKNOWLEDGED',
): TestIncident {
  return {
    id: incidentId,
    clientRequestId:
      '93000000-0000-4000-8000-000000000001',
    incidentType: 'SOS',
    status,
    location: null,
    acknowledgement:
      status === 'REPORTED'
        ? null
        : {
            acknowledgedAt:
              '2026-09-10T00:11:00.000Z',
            acknowledgedByUserId:
              operatorUserId,
          },
    createdAt: reportedAt,
    updatedAt: reportedAt,
  };
}

function allowedNextActions(
  status: TestIncidentStatus,
): string[] {
  switch (status) {
    case 'REPORTED':
      return ['ACKNOWLEDGE'];
    case 'ACKNOWLEDGED':
      return ['TRIAGE'];
    case 'TRIAGED':
      return ['ASSIGN'];
    case 'ASSIGNED':
      return ['START_RESPONSE'];
    case 'RESPONDING':
      return ['RESOLVE'];
    case 'RESOLVED':
      return ['CLOSE'];
    case 'CLOSED':
      return [];
  }
}

function makeSocIncident(
  status:
    TestIncidentStatus,
): TestSocIncident {
  const resolved =
    status === 'RESOLVED' ||
    status === 'CLOSED';

  return {
    ...makeTouristIncident(status),
    touristUserId,
    assignment: {
      responderUserId,
      assignedAt:
        '2026-09-10T00:13:00.000Z',
    },
    resolvedAt: resolved
      ? '2026-09-10T00:20:00.000Z'
      : null,
    closedAt:
      status === 'CLOSED'
        ? '2026-09-10T00:25:00.000Z'
        : null,
    allowedNextActions:
      allowedNextActions(status),
    timeline: [
      {
        id:
          '94000000-0000-4000-8000-000000000001',
        actorUserId:
          touristUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
        createdAt: reportedAt,
      },
      {
        id:
          '94000000-0000-4000-8000-000000000002',
        actorUserId:
          operatorUserId,
        previousStatus:
          status === 'CLOSED'
            ? 'RESOLVED'
            : 'RESPONDING',
        newStatus: status,
        note:
          status === 'CLOSED'
            ? 'Incident record closed.'
            : 'Incident condition stabilized.',
        createdAt:
          status === 'CLOSED'
            ? '2026-09-10T00:25:00.000Z'
            : '2026-09-10T00:20:00.000Z',
      },
    ],
  };
}

function makeMessage({
  id,
  senderUserId,
  senderRole,
  text,
  clientMessageId = null,
  createdAt = messageAt,
}: {
  id: string;
  senderUserId: string;
  senderRole:
    TestMessage['senderRole'];
  text: string;
  clientMessageId?: string | null;
  createdAt?: string;
}): TestMessage {
  return {
    id,
    incidentId,
    senderUserId,
    senderRole,
    clientMessageId,
    type: 'TEXT',
    textContent: text,
    attachment: null,
    createdAt,
  };
}

async function mockTouristIncident(
  page: Page,
  status:
    TestIncidentStatus =
      'ACKNOWLEDGED',
) {
  await page.route(
    '**/api/v1/incidents/me',
    async (route) => {
      if (
        await fulfillOptions(route)
      ) {
        return;
      }

      expect(
        route.request()
          .headers()
          .authorization,
      ).toBe(
        `Bearer ${touristToken}`,
      );

      await fulfillJson(
        route,
        [
          makeTouristIncident(
            status,
          ),
        ],
      );
    },
  );
}

async function mockSocIncident(
  page: Page,
  status: TestIncidentStatus,
) {
  await page.route(
    `**/api/v1/soc/incidents/${incidentId}`,
    async (route) => {
      if (
        await fulfillOptions(route)
      ) {
        return;
      }

      expect(
        route.request()
          .headers()
          .authorization,
      ).toBe(
        `Bearer ${socToken}`,
      );

      await fulfillJson(
        route,
        makeSocIncident(status),
      );
    },
  );
}

test(
  'Tourist loads incident conversation history and stores a text message',
  async ({ page }) => {
    await mockTouristIncident(
      page,
    );

    const messages: TestMessage[] = [
      makeMessage({
        id:
          '95000000-0000-4000-8000-000000000001',
        senderUserId:
          operatorUserId,
        senderRole:
          'SOC_OPERATOR',
        text:
          'Please remain in a safe location and share any relevant update here.',
      }),
    ];

    let submitted:
      | SubmittedMessage
      | null = null;

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages*`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        expect(
          route.request()
            .headers()
            .authorization,
        ).toBe(
          `Bearer ${touristToken}`,
        );

        if (
          route.request().method() ===
          'GET'
        ) {
          await fulfillJson(
            route,
            {
              messages,
              nextCursor: null,
            },
          );
          return;
        }

        submitted =
          route.request()
            .postDataJSON() as
            SubmittedMessage;

        expect(submitted.type)
          .toBe('TEXT');

        expect(submitted.text)
          .toBe(
            'I am indoors now and can remain here.',
          );

        expect(
          submitted.clientMessageId,
        ).toMatch(
          /^[0-9a-f-]{36}$/i,
        );

        const stored =
          makeMessage({
            id:
              '95000000-0000-4000-8000-000000000002',
            senderUserId:
              touristUserId,
            senderRole:
              'TOURIST',
            text:
              submitted.text,
            clientMessageId:
              submitted
                .clientMessageId,
            createdAt:
              '2026-09-10T00:16:00.000Z',
          });

        messages.push(stored);

        await fulfillJson(
          route,
          {
            created: true,
            message: stored,
          },
          201,
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await expect(
      page.getByText(
        'Please remain in a safe location and share any relevant update here.',
      ),
    ).toBeVisible();

    await page
      .getByLabel('Describe your situation')
      .fill(
        'I am indoors now and can remain here.',
      );

    await page
      .getByRole('button', {
        name: 'Send update',
      })
      .click();

    await expect(
      page.getByText(
        'I am indoors now and can remain here.',
      ),
    ).toBeVisible();

    expect(submitted)
      .not.toBeNull();

    await expect(
      page.locator(
        '.incident-conversation__message--sent',
      ).filter({
        hasText:
          'I am indoors now and can remain here.',
      }),
    ).toBeVisible();
  },
);

test(
  'Tourist retry after a lost message response reuses the same client message ID',
  async ({ page }) => {
    await mockTouristIncident(
      page,
    );

    const requestIds:
      string[] = [];

    let postCount = 0;

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages*`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        if (
          route.request().method() ===
          'GET'
        ) {
          await fulfillJson(
            route,
            {
              messages: [],
              nextCursor: null,
            },
          );
          return;
        }

        const body =
          route.request()
            .postDataJSON() as
            SubmittedMessage;

        requestIds.push(
          body.clientMessageId,
        );

        postCount += 1;

        if (postCount === 1) {
          await route.abort(
            'failed',
          );
          return;
        }

        const stored =
          makeMessage({
            id:
              '95000000-0000-4000-8000-000000000003',
            senderUserId:
              touristUserId,
            senderRole:
              'TOURIST',
            text: body.text,
            clientMessageId:
              body.clientMessageId,
          });

        await fulfillJson(
          route,
          {
            created: false,
            message: stored,
          },
          201,
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await page
      .getByLabel('Describe your situation')
      .fill(
        'The road beside me is blocked.',
      );

    await page
      .getByRole('button', {
        name: 'Send update',
      })
      .click();

    await expect(
      page.getByText(
        'did not confirm whether this message was stored',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name: 'Send update',
      })
      .click();

    await expect(
      page.locator(
        '.incident-conversation__message--sent',
      ).filter({
        hasText:
          'The road beside me is blocked.',
      }),
    ).toBeVisible();

    expect(requestIds)
      .toHaveLength(2);

    expect(requestIds[0])
      .toBe(requestIds[1]);
  },
);

test(
  'SOC reads tourist messages and can add incident communication while resolved',
  async ({ page }) => {
    await mockSocIncident(
      page,
      'RESOLVED',
    );

    const messages: TestMessage[] = [
      makeMessage({
        id:
          '95000000-0000-4000-8000-000000000004',
        senderUserId:
          touristUserId,
        senderRole: 'TOURIST',
        text:
          'I reached the marked shelter and am waiting there.',
      }),
    ];

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages*`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        expect(
          route.request()
            .headers()
            .authorization,
        ).toBe(
          `Bearer ${socToken}`,
        );

        if (
          route.request().method() ===
          'GET'
        ) {
          await fulfillJson(
            route,
            {
              messages,
              nextCursor: null,
            },
          );
          return;
        }

        const body =
          route.request()
            .postDataJSON() as
            SubmittedMessage;

        expect(body.text)
          .toBe(
            'Your update is recorded. Continue following the on-site safety guidance.',
          );

        const stored =
          makeMessage({
            id:
              '95000000-0000-4000-8000-000000000005',
            senderUserId:
              operatorUserId,
            senderRole:
              'SOC_OPERATOR',
            text: body.text,
            clientMessageId:
              body.clientMessageId,
            createdAt:
              '2026-09-10T00:21:00.000Z',
          });

        messages.push(stored);

        await fulfillJson(
          route,
          {
            created: true,
            message: stored,
          },
          201,
        );
      },
    );

    await page.goto(
      socHarnessPath,
    );

    await expect(
      page.getByText(
        'I reached the marked shelter and am waiting there.',
      ),
    ).toBeVisible();

    await expect(
      page.getByRole(
        'heading',
        {
          name:
            'Close incident',
        },
      ),
    ).toBeVisible();

    await page
      .getByLabel('Message')
      .fill(
        'Your update is recorded. Continue following the on-site safety guidance.',
      );

    await page
      .getByRole('button', {
        name: 'Send message',
      })
      .click();

    await expect(
      page.locator(
        '.incident-conversation__message--operations',
      ).filter({
        hasText:
          'Your update is recorded. Continue following the on-site safety guidance.',
      }),
    ).toBeVisible();

    await expect(
      page.locator(
        '.incident-conversation__message--sent',
      ).filter({
        hasText:
          'Your update is recorded. Continue following the on-site safety guidance.',
      }),
    ).toBeVisible();
  },
);

test(
  'closed incident conversation preserves history and is read-only',
  async ({ page }) => {
    await mockSocIncident(
      page,
      'CLOSED',
    );

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages*`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        expect(
          route.request().method(),
        ).toBe('GET');

        await fulfillJson(
          route,
          {
            messages: [
              makeMessage({
                id:
                  '95000000-0000-4000-8000-000000000006',
                senderUserId:
                  touristUserId,
                senderRole:
                  'TOURIST',
                text:
                  'Final tourist update retained with the incident.',
              }),
              makeMessage({
                id:
                  '95000000-0000-4000-8000-000000000007',
                senderUserId:
                  operatorUserId,
                senderRole:
                  'SOC_OPERATOR',
                text:
                  'Final operations note retained in the conversation.',
                createdAt:
                  '2026-09-10T00:24:00.000Z',
              }),
            ],
            nextCursor: null,
          },
        );
      },
    );

    await page.goto(
      socHarnessPath,
    );

    await expect(
      page.getByText(
        'Final tourist update retained with the incident.',
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Final operations note retained in the conversation.',
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Conversation is read-only',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByLabel('Message'),
    ).toHaveCount(0);

    await expect(
      page.getByRole('button', {
        name: 'Send message',
      }),
    ).toHaveCount(0);
  },
);
