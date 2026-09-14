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

const closedConversationIncidentId =
  '91100000-0000-4000-8000-000000000002';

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
  assignment:
    | {
        responderUserId: string;
        assignedAt: string;
      }
    | null;
  resolvedAt: string | null;
  closedAt: string | null;
  allowedNextActions: string[];
  priorityHistory: [];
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
  type: 'TEXT' | 'VOICE';
  textContent: string | null;
  attachment:
    | {
        id: string;
        mediaType: 'VOICE';
        mimeType: string;
        sizeBytes: string;
        durationMs: number;
        createdAt: string;
      }
    | null;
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
      evaluatedAt: reportedAt,
      override: null,
    },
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
    priorityHistory: [],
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


function makeVoiceMessage({
  id,
  senderUserId,
  senderRole,
  clientMessageId = null,
  durationMs = 1_000,
  createdAt = messageAt,
}: {
  id: string;
  senderUserId: string;
  senderRole:
    TestMessage['senderRole'];
  clientMessageId?: string | null;
  durationMs?: number;
  createdAt?: string;
}): TestMessage {
  return {
    id,
    incidentId,
    senderUserId,
    senderRole,
    clientMessageId,
    type: 'VOICE',
    textContent: null,
    attachment: {
      id:
        `${id.slice(0, -1)}a`,
      mediaType: 'VOICE',
      mimeType: 'audio/webm',
      sizeBytes: '512',
      durationMs,
      createdAt,
    },
    createdAt,
  };
}

async function installVoiceBrowserMocks(
  page: Page,
) {
  await page.addInitScript(() => {
    Object.defineProperty(
      navigator,
      'mediaDevices',
      {
        configurable: true,
        value: {
          getUserMedia: async () => ({
            getTracks: () => [
              {
                stop: () => undefined,
              },
            ],
          }),
        },
      },
    );

    class MockMediaRecorder {
      static isTypeSupported(
        mimeType: string,
      ) {
        return mimeType.startsWith(
          'audio/webm',
        );
      }

      state: RecordingState =
        'inactive';

      mimeType: string;

      ondataavailable:
        | ((event: BlobEvent) => void)
        | null = null;

      onstop:
        | ((event: Event) => void)
        | null = null;

      onerror:
        | ((event: Event) => void)
        | null = null;

      constructor(
        _stream: MediaStream,
        options?: MediaRecorderOptions,
      ) {
        this.mimeType =
          options?.mimeType ??
          'audio/webm';
      }

      start() {
        this.state = 'recording';
      }

      stop() {
        if (
          this.state === 'inactive'
        ) {
          return;
        }

        this.state = 'inactive';

        const data =
          new Blob(
            [
              new Uint8Array([
                0x1a,
                0x45,
                0xdf,
                0xa3,
                0x42,
                0x86,
                0x81,
                0x01,
              ]),
            ],
            {
              type: this.mimeType,
            },
          );

        this.ondataavailable?.(
          {
            data,
          } as BlobEvent,
        );

        this.onstop?.(
          new Event('stop'),
        );
      }
    }

    Object.defineProperty(
      window,
      'MediaRecorder',
      {
        configurable: true,
        value: MockMediaRecorder,
      },
    );

    Object.defineProperty(
      HTMLMediaElement.prototype,
      'play',
      {
        configurable: true,
        value: function () {
          this.dispatchEvent(
            new Event('play'),
          );

          return Promise.resolve();
        },
      },
    );

    Object.defineProperty(
      HTMLMediaElement.prototype,
      'pause',
      {
        configurable: true,
        value: function () {
          this.dispatchEvent(
            new Event('pause'),
          );
        },
      },
    );

    Object.defineProperty(
      HTMLMediaElement.prototype,
      'load',
      {
        configurable: true,
        value: function () {
          return undefined;
        },
      },
    );
  });

  await page.route(
    'https://voice.example.test/**',
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/ogg',
        body: Buffer.from([
          0x4f,
          0x67,
          0x67,
          0x53,
          0x00,
          0x02,
          0x00,
          0x00,
        ]),
      });
    },
  );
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
  'Tourist can open and pin a specific incident conversation, including closed history',
  async ({ page }) => {
    const newestActive =
      makeTouristIncident(
        'ACKNOWLEDGED',
      );

    newestActive.createdAt =
      '2026-09-10T00:20:00.000Z';
    newestActive.updatedAt =
      newestActive.createdAt;

    const closedHistory = {
      ...makeTouristIncident(
        'CLOSED',
      ),
      id:
        closedConversationIncidentId,
      clientRequestId:
        '93000000-0000-4000-8000-000000000002',
      createdAt:
        '2026-09-10T00:05:00.000Z',
      updatedAt:
        '2026-09-10T00:25:00.000Z',
    };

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

        /*
         * Intentionally return history first. The dashboard
         * must derive its own newest-active fallback.
         */
        await fulfillJson(
          route,
          [
            closedHistory,
            newestActive,
          ],
        );
      },
    );

    await page.route(
      '**/api/v1/incidents/*/messages*',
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

        expect(
          route.request().method(),
        ).toBe('GET');

        await fulfillJson(
          route,
          {
            messages: [],
            nextCursor: null,
          },
        );
      },
    );

    await page.goto(
      `${touristHarnessPath}?incident=${closedConversationIncidentId}#tourist-incident-update`,
    );

    const reference =
      page.locator(
        '.tourist-incident-update__reference',
      );

    await expect(
      reference,
    ).toContainText(
      closedConversationIncidentId.slice(
        0,
        8,
      ),
    );

    await expect(
      page.getByText(
        'Conversation is read-only',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    const pinButton =
      page.getByRole(
        'button',
        {
          name:
            'Pin conversation',
        },
      );

    await expect(
      pinButton,
    ).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await pinButton.click();

    await expect(
      page.getByRole(
        'button',
        {
          name:
            'Unpin conversation',
        },
      ),
    ).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    /*
     * The one-time query selection has been consumed.
     * The closed conversation now survives refresh only
     * because the tourist explicitly pinned it.
     */
    await page.reload();

    await expect(
      reference,
    ).toContainText(
      closedConversationIncidentId.slice(
        0,
        8,
      ),
    );

    await expect(
      page.getByText(
        'Conversation is read-only',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await page
      .getByRole(
        'button',
        {
          name:
            'Unpin conversation',
        },
      )
      .click();

    await page.reload();

    await expect(
      reference,
    ).toContainText(
      incidentId.slice(
        0,
        8,
      ),
    );

    await expect(
      page.getByText(
        'Conversation is read-only',
        {
          exact: true,
        },
      ),
    ).toHaveCount(0);
  },
);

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
  'SOC reads tourist messages and can send text and private voice communication while resolved',
  async ({ page }) => {
    await installVoiceBrowserMocks(
      page,
    );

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

    let playbackPostCount = 0;

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages**`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        const request =
          route.request();

        const pathname =
          new URL(
            request.url(),
          ).pathname;

        expect(
          request.headers()
            .authorization,
        ).toBe(
          `Bearer ${socToken}`,
        );

        if (
          request.method() ===
            'GET' &&
          pathname ===
            `/api/v1/incidents/${incidentId}/messages`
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

        if (
          request.method() ===
            'POST' &&
          pathname ===
            `/api/v1/incidents/${incidentId}/messages/voice`
        ) {
          const contentType =
            request.headers()[
              'content-type'
            ];

          expect(
            contentType,
          ).toContain(
            'multipart/form-data; boundary=',
          );

          const body =
            request.postData() ?? '';

          const idMatch =
            body.match(
              /name="clientMessageId"\r?\n\r?\n([0-9a-f-]{36})/i,
            );

          expect(idMatch)
            .not.toBeNull();

          expect(body)
            .toContain(
              'filename="voice-note.webm"',
            );

          expect(body)
            .toContain(
              'Content-Type: audio/webm',
            );

          const storedVoice =
            makeVoiceMessage({
              id:
                '95000000-0000-4000-8000-000000000025',
              senderUserId:
                operatorUserId,
              senderRole:
                'SOC_OPERATOR',
              clientMessageId:
                idMatch?.[1] ?? '',
              durationMs: 2_400,
              createdAt:
                '2026-09-10T00:22:00.000Z',
            });

          messages.push(
            storedVoice,
          );

          await fulfillJson(
            route,
            {
              created: true,
              message:
                storedVoice,
            },
            201,
          );
          return;
        }

        if (
          request.method() ===
            'POST' &&
          pathname.endsWith(
            '/voice-playback',
          )
        ) {
          playbackPostCount += 1;

          await fulfillJson(
            route,
            {
              url:
                'https://voice.example.test/soc-created.webm?token=short-lived',
              expiresAt:
                '2026-09-10T00:28:00.000Z',
            },
          );
          return;
        }

        if (
          request.method() ===
            'POST' &&
          pathname ===
            `/api/v1/incidents/${incidentId}/messages`
        ) {
          const body =
            request.postDataJSON() as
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
          return;
        }

        throw new Error(
          `Unexpected SOC incident message request: ${request.method()} ${pathname}`,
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

    await expect(
      page.getByRole(
        'button',
        {
          name:
            'Record voice note',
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

    await page
      .getByRole('button', {
        name: 'Record voice note',
      })
      .click();

    await expect(
      page.getByText(
        /^Recording 0:0[0-9]$/,
      ),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name: 'Stop',
      })
      .click();

    await expect(
      page.getByLabel(
        'Voice note preview',
      ),
    ).toHaveCount(1);

    await page
      .getByRole('button', {
        name: 'Send voice note',
      })
      .click();

    const sentVoice =
      page.locator(
        '.incident-conversation__message--sent',
      ).filter({
        has:
          page.getByRole(
            'button',
            {
              name:
                'Play voice note',
            },
          ),
      });

    await expect(
      sentVoice,
    ).toBeVisible();

    expect(
      playbackPostCount,
    ).toBe(0);

    await sentVoice
      .getByRole('button', {
        name: 'Play voice note',
      })
      .click();

    expect(
      playbackPostCount,
    ).toBe(0);
  },
);

test(
  'Tourist records, previews, retries, stores, and plays a private voice note',
  async ({ page }) => {
    await installVoiceBrowserMocks(
      page,
    );

    await mockTouristIncident(
      page,
    );

    const messages: TestMessage[] =
      [];

    const submittedVoiceIds:
      string[] = [];

    let voicePostCount = 0;
    let playbackPostCount = 0;

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages**`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        const request =
          route.request();

        const pathname =
          new URL(
            request.url(),
          ).pathname;

        expect(
          request.headers()
            .authorization,
        ).toBe(
          `Bearer ${touristToken}`,
        );

        if (
          request.method() ===
            'GET' &&
          pathname ===
            `/api/v1/incidents/${incidentId}/messages`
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

        if (
          request.method() ===
            'POST' &&
          pathname ===
            `/api/v1/incidents/${incidentId}/messages/voice`
        ) {
          const contentType =
            request.headers()[
              'content-type'
            ];

          expect(
            contentType,
          ).toContain(
            'multipart/form-data; boundary=',
          );

          const body =
            request.postData() ?? '';

          const idMatch =
            body.match(
              /name="clientMessageId"\r?\n\r?\n([0-9a-f-]{36})/i,
            );

          expect(idMatch)
            .not.toBeNull();

          submittedVoiceIds.push(
            idMatch?.[1] ?? '',
          );

          expect(body)
            .toContain(
              'filename="voice-note.webm"',
            );

          expect(body)
            .toContain(
              'Content-Type: audio/webm',
            );

          expect(body)
            .not.toContain(
              'Content-Type: audio/webm;codecs=opus',
            );

          voicePostCount += 1;

          if (
            voicePostCount === 1
          ) {
            await route.abort(
              'failed',
            );
            return;
          }

          const stored =
            makeVoiceMessage({
              id:
                '95000000-0000-4000-8000-000000000020',
              senderUserId:
                touristUserId,
              senderRole:
                'TOURIST',
              clientMessageId:
                submittedVoiceIds[
                  submittedVoiceIds.length -
                    1
                ],
            });

          messages.push(
            stored,
          );

          await fulfillJson(
            route,
            {
              created: false,
              message: stored,
            },
            201,
          );
          return;
        }

        if (
          request.method() ===
            'POST' &&
          pathname.endsWith(
            '/voice-playback',
          )
        ) {
          playbackPostCount += 1;

          await fulfillJson(
            route,
            {
              url:
                'https://voice.example.test/tourist.webm?token=short-lived',
              expiresAt:
                '2026-09-10T00:18:00.000Z',
            },
          );
          return;
        }

        throw new Error(
          `Unexpected incident message request: ${request.method()} ${pathname}`,
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await page
      .getByRole('button', {
        name: 'Record voice note',
      })
      .click();

    await expect(
      page.getByText(
        /^Recording 0:0[0-9]$/,
      ),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name: 'Stop',
      })
      .click();

    await expect(
      page.getByLabel(
        'Voice note preview',
      ),
    ).toHaveCount(1);

    await page
      .getByRole('button', {
        name: 'Send voice note',
      })
      .click();

    await expect(
      page.getByText(
        'did not confirm whether this voice note was stored',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name: 'Send voice note',
      })
      .click();

    expect(
      submittedVoiceIds,
    ).toHaveLength(2);

    expect(
      submittedVoiceIds[0],
    ).toBe(
      submittedVoiceIds[1],
    );

    await expect(
      page.locator(
        '.incident-conversation__message--sent',
      ).filter({
        has:
          page.getByRole(
            'button',
            {
              name: 'Play voice note',
            },
          ),
      }),
    ).toBeVisible();

    expect(
      playbackPostCount,
    ).toBe(0);

    await page
      .getByRole('button', {
        name: 'Play voice note',
      })
      .click();

    expect(
      playbackPostCount,
    ).toBe(0);

    const storedVoiceMessage =
      page.locator(
        '.incident-conversation__message--sent',
      ).filter({
        has:
          page.getByRole(
            'button',
            {
              name:
                /^(Play|Pause) voice note$/,
            },
          ),
      });

    const playbackAudio =
      storedVoiceMessage.locator(
        'audio',
      );

    await expect(
      playbackAudio,
    ).toHaveAttribute(
      'src',
      /^blob:/,
    );

    await storedVoiceMessage
      .getByRole('button', {
        name: 'Pause voice note',
      })
      .click();

    await expect(
      playbackAudio,
    ).not.toHaveAttribute('src');

    await expect(
      storedVoiceMessage
        .getByRole('button', {
          name: 'Play voice note',
        }),
    ).toBeVisible();
  },
);

test(
  'SOC can play a stored voice note from closed history but cannot record one',
  async ({ page }) => {
    await installVoiceBrowserMocks(
      page,
    );

    await mockSocIncident(
      page,
      'CLOSED',
    );

    const voiceMessage =
      makeVoiceMessage({
        id:
          '95000000-0000-4000-8000-000000000021',
        senderUserId:
          touristUserId,
        senderRole:
          'TOURIST',
        durationMs: 2_400,
      });

    let playbackPostCount = 0;

    await page.route(
      `**/api/v1/incidents/${incidentId}/messages**`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        const request =
          route.request();

        const pathname =
          new URL(
            request.url(),
          ).pathname;

        expect(
          request.headers()
            .authorization,
        ).toBe(
          `Bearer ${socToken}`,
        );

        if (
          request.method() ===
            'GET' &&
          pathname ===
            `/api/v1/incidents/${incidentId}/messages`
        ) {
          await fulfillJson(
            route,
            {
              messages: [
                voiceMessage,
              ],
              nextCursor: null,
            },
          );
          return;
        }

        if (
          request.method() ===
            'POST' &&
          pathname.endsWith(
            '/voice-playback',
          )
        ) {
          playbackPostCount += 1;

          await fulfillJson(
            route,
            {
              url:
                'https://voice.example.test/soc.webm?token=short-lived',
              expiresAt:
                '2026-09-10T00:28:00.000Z',
            },
          );
          return;
        }

        throw new Error(
          `Unexpected SOC incident message request: ${request.method()} ${pathname}`,
        );
      },
    );

    await page.goto(
      socHarnessPath,
    );

    await expect(
      page.getByText(
        'Conversation is read-only',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole('button', {
        name: 'Record voice note',
      }),
    ).toHaveCount(0);

    await expect
      .poll(
        () => playbackPostCount,
      )
      .toBe(1);

    await page
      .getByRole('button', {
        name: 'Play voice note',
      })
      .click();

    expect(
      playbackPostCount,
    ).toBe(1);

    await expect(
      page.getByLabel('Message'),
    ).toHaveCount(0);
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
