import {
  expect,
  test,
  type Page,
  type Route,
} from '@playwright/test';

const queueHarnessPath =
  '/playwright-soc';

const detailHarnessPath =
  '/playwright-soc-incident';

const socToken =
  'stage7-soc-playwright-token';

const touristToken =
  'stage7-tourist-playwright-token';

const incidentIdA =
  '91000000-0000-4000-8000-000000000001';

const incidentIdB =
  '91000000-0000-4000-8000-000000000002';

const incidentIdC =
  '91000000-0000-4000-8000-000000000003';

const touristUserId =
  '92000000-0000-4000-8000-000000000001';

const operatorUserId =
  '92000000-0000-4000-8000-000000000002';

const otherOperatorUserId =
  '92000000-0000-4000-8000-000000000003';

const responderAUserId =
  '92000000-0000-4000-8000-000000000004';

const responderBUserId =
  '92000000-0000-4000-8000-000000000005';

const reportedAt =
  '2026-09-07T06:30:00.000Z';

const transitionTimes = {
  ACKNOWLEDGED:
    '2026-09-07T06:31:00.000Z',
  TRIAGED:
    '2026-09-07T06:32:00.000Z',
  ASSIGNED:
    '2026-09-07T06:33:00.000Z',
  RESPONDING:
    '2026-09-07T06:34:00.000Z',
  RESOLVED:
    '2026-09-07T06:35:00.000Z',
  CLOSED:
    '2026-09-07T06:36:00.000Z',
} as const;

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

type TestLifecycleAction =
  | 'ACKNOWLEDGE'
  | 'TRIAGE'
  | 'ASSIGN'
  | 'START_RESPONSE'
  | 'RESOLVE'
  | 'CLOSE';

type TransitionStatus =
  Exclude<
    TestIncidentStatus,
    'REPORTED'
  >;

interface TestTimelineEvent {
  id: string;
  actorUserId: string;
  previousStatus:
    | TestIncidentStatus
    | null;
  newStatus: TestIncidentStatus;
  note: string | null;
  createdAt: string;
}

interface TestSocIncident {
  id: string;
  clientRequestId: string;
  incidentType: 'SOS';
  status: TestIncidentStatus;
  responderStatus: null;
  location:
    | {
        latitude: number;
        longitude: number;
        accuracyM: number;
        capturedAt: string;
        source:
          | 'SOS_SUBMISSION'
          | 'CURRENT_LOCATION';
      }
    | null;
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
    computedPriority: 'HIGH';
    effectivePriority: 'HIGH';
    reasons: Array<{
      code: string;
      message: string;
      riskZoneId: string | null;
      riskZoneName: string | null;
      riskZoneSeverity:
        | 'LOW'
        | 'MODERATE'
        | 'HIGH'
        | 'EXTREME'
        | null;
    }>;
    signals: Array<
      Record<string, unknown>
    >;
    rulesetVersion: string | null;
    evaluatedAt: string | null;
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
  allowedNextActions:
    TestLifecycleAction[];
  timeline: TestTimelineEvent[];
  priorityHistory: [];
  feedback: null;
  assignmentHistory: [];
}

interface SubmittedLifecycleAction {
  action: string;
  body:
    | Record<string, unknown>
    | null;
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

function allowedNextActions(
  status: TestIncidentStatus,
): TestLifecycleAction[] {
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

function expectedPreviousStatus(
  target: TransitionStatus,
): TestIncidentStatus {
  switch (target) {
    case 'ACKNOWLEDGED':
      return 'REPORTED';

    case 'TRIAGED':
      return 'ACKNOWLEDGED';

    case 'ASSIGNED':
      return 'TRIAGED';

    case 'RESPONDING':
      return 'ASSIGNED';

    case 'RESOLVED':
      return 'RESPONDING';

    case 'CLOSED':
      return 'RESOLVED';
  }
}

function makeReportedIncident(
  id = incidentIdA,
): TestSocIncident {
  return {
    id,
    clientRequestId:
      '93000000-0000-4000-8000-000000000001',
    incidentType: 'SOS',
    status: 'REPORTED',
    responderStatus: null,
    location: {
      latitude: 27.325,
      longitude: 88.625,
      accuracyM: 8,
      capturedAt:
        '2026-09-07T06:29:50.000Z',
      source: 'SOS_SUBMISSION',
    },
    acknowledgement: null,
    createdAt: reportedAt,
    updatedAt: reportedAt,
    touristUserId,
    priority: {
      computedPriority: 'HIGH',
      effectivePriority: 'HIGH',
      reasons: [
        {
          code:
            'INSIDE_HIGH_RISK_ZONE',
          message:
            'The incident location is inside an active high-severity risk zone.',
          riskZoneId:
            '94000000-0000-4000-8000-000000000001',
          riskZoneName:
            'Stage 11 test risk zone',
          riskZoneSeverity:
            'HIGH',
        },
      ],
      signals: [],
      rulesetVersion:
        'STAGE11_V1',
      evaluatedAt:
        '2026-09-07T06:30:05.000Z',
      override: null,
    },
    assignment: null,
    resolvedAt: null,
    closedAt: null,
    allowedNextActions: [
      'ACKNOWLEDGE',
    ],
    priorityHistory: [],
    feedback: null,
    assignmentHistory: [],
    timeline: [
      {
        id: `${id}-reported`,
        actorUserId:
          touristUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
        createdAt: reportedAt,
      },
    ],
  };
}

function advanceIncident(
  incident: TestSocIncident,
  target: TransitionStatus,
  note: string | null,
  {
    actorUserId =
      operatorUserId,
    responderUserId =
      responderAUserId,
  }: {
    actorUserId?: string;
    responderUserId?: string;
  } = {},
) {
  const expected =
    expectedPreviousStatus(
      target,
    );

  if (
    incident.status !== expected
  ) {
    throw new Error(
      `Test attempted invalid transition ${incident.status} -> ${target}.`,
    );
  }

  const transitionedAt =
    transitionTimes[target];

  if (
    target ===
    'ACKNOWLEDGED'
  ) {
    incident.acknowledgement = {
      acknowledgedAt:
        transitionedAt,
      acknowledgedByUserId:
        actorUserId,
    };
  }

  if (target === 'ASSIGNED') {
    incident.assignment = {
      responderUserId,
      assignedAt:
        transitionedAt,
    };
  }

  if (target === 'RESOLVED') {
    incident.resolvedAt =
      transitionedAt;
  }

  if (target === 'CLOSED') {
    incident.closedAt =
      transitionedAt;
  }

  incident.timeline.push({
    id:
      `${incident.id}-${target.toLowerCase()}`,
    actorUserId,
    previousStatus:
      incident.status,
    newStatus: target,
    note,
    createdAt:
      transitionedAt,
  });

  incident.status = target;
  incident.updatedAt =
    transitionedAt;
  incident.allowedNextActions =
    allowedNextActions(target);
}

function makeIncidentAtStatus(
  status: TestIncidentStatus,
  id = incidentIdA,
): TestSocIncident {
  const incident =
    makeReportedIncident(id);

  const transitions:
    TransitionStatus[] = [
      'ACKNOWLEDGED',
      'TRIAGED',
      'ASSIGNED',
      'RESPONDING',
      'RESOLVED',
      'CLOSED',
    ];

  for (
    const target
    of transitions
  ) {
    if (
      status === 'REPORTED'
    ) {
      break;
    }

    advanceIncident(
      incident,
      target,
      target ===
      'ACKNOWLEDGED'
        ? null
        : `Existing ${target.toLowerCase()} note.`,
    );

    if (target === status) {
      break;
    }
  }

  return incident;
}

async function mockDetailRead(
  page: Page,
  getIncident:
    () => TestSocIncident,
) {
  await page.route(
    `**/api/v1/soc/incidents/${incidentIdA}`,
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
        getIncident(),
      );
    },
  );
}

async function mockResponderList(
  page: Page,
) {
  await page.route(
    '**/api/v1/soc/responders',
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
        [
          {
            userId:
              responderAUserId,
            displayName:
              'Aarav Singh',
            teamLabel:
              'North Response',
            availability:
              'AVAILABLE',
            operationalState:
              'AVAILABLE',
            assignable: true,
          },
          {
            userId:
              responderBUserId,
            displayName:
              'Meera Das',
            teamLabel:
              'Central Response',
            availability:
              'AVAILABLE',
            operationalState:
              'AVAILABLE',
            assignable: true,
          },
        ],
      );
    },
  );
}

test('signed-out production SOC incident detail remains protected',
  async ({ page }) => {
    await page.goto(
      `/soc/incidents/${incidentIdA}`,
    );

    await expect(page).toHaveURL(
      /\/auth\/login$/,
    );

    await expect(
      page.getByRole('heading', {
        level: 1,
        name:
          'Sign in to your account',
      }),
    ).toBeVisible();
  },
);

test('failed SOC queue load cannot masquerade as a confirmed empty queue',
  async ({ page }) => {
    await page.route(
      '**/api/v1/soc/incidents',
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        await fulfillJson(
          route,
          {
            message:
              'Temporary queue failure',
          },
          503,
        );
      },
    );

    await page.goto(
      queueHarnessPath,
    );

    await expect(
      page.locator(
        '.sos-message--error[role="alert"]',
      ),
    ).toContainText(
      'The persisted incident queue could not be loaded.',
    );

    await expect(
      page.locator(
        '.soc-queue-summary',
      ),
    ).toHaveCount(0);

    await expect(
      page.getByText(
        'No persisted SOS incidents',
        {
          exact: true,
        },
      ),
    ).toHaveCount(0);
  },
);

test('lost quick acknowledgement response is reported as uncertain',
  async ({ page }) => {
    const reported =
      makeIncidentAtStatus(
        'REPORTED',
        incidentIdA,
      );

    await page.route(
      '**/api/v1/soc/incidents',
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        await fulfillJson(
          route,
          [reported],
        );
      },
    );

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}/acknowledge`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        await route.abort(
          'failed',
        );
      },
    );

    await page.goto(
      queueHarnessPath,
    );

    await page
      .getByRole('button', {
        name: 'Acknowledge SOS',
      })
      .click();

    await expect(
      page.getByText(
        'The platform did not confirm whether this acknowledgement was recorded.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await expect(
      page
        .locator(
          '.soc-incident-card .incident-status',
        )
        .filter({
          hasText: 'Received',
        }),
    ).toBeVisible();
  },
);

test('responder-option failure preserves authoritative TRIAGED detail and disables assignment',
  async ({ page }) => {
    const current =
      makeIncidentAtStatus(
        'TRIAGED',
      );

    await mockDetailRead(
      page,
      () => current,
    );

    await page.route(
      '**/api/v1/soc/responders',
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        await fulfillJson(
          route,
          {
            message:
              'Temporary responder-list failure',
          },
          503,
        );
      },
    );

    await page.goto(
      detailHarnessPath,
    );

    await expect(
      page.getByRole('heading', {
        name: 'Assign responder',
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Responder options could not be loaded.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByLabel(
        'Active responder',
      ),
    ).toBeDisabled();

    await expect(
      page.getByRole('button', {
        name: 'Assign responder',
      }),
    ).toBeDisabled();
  },
);

test('SOC queue orders newest incidents first and navigates through the development detail harness',
  async ({ page }) => {
    const reported =
      makeIncidentAtStatus(
        'REPORTED',
        incidentIdA,
      );

    const responding =
      makeIncidentAtStatus(
        'RESPONDING',
        incidentIdB,
      );

    const closed =
      makeIncidentAtStatus(
        'CLOSED',
        incidentIdC,
      );

    reported.createdAt =
      '2026-09-07T06:30:00.000Z';
    responding.createdAt =
      '2026-09-07T06:31:00.000Z';
    closed.createdAt =
      '2026-09-07T06:32:00.000Z';

    await page.route(
      '**/api/v1/soc/incidents',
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
          [
            closed,
            responding,
            reported,
          ],
        );
      },
    );

    await mockDetailRead(
      page,
      () => reported,
    );

    await page.goto(
      queueHarnessPath,
    );

    await page
      .getByLabel(
        'Queue filter',
      )
      .selectOption(
        'ALL',
      );

    await expect(
      page.locator(
        '.soc-incident-card .incident-status',
      ),
    ).toHaveText([
      'Closed',
      'Response in progress',
      'Received',
    ]);

    const reportedCard =
      page.locator(
        '.soc-incident-card',
      ).filter({
        hasText: incidentIdA,
      });

    await expect(
      reportedCard.getByText(
        '27.32500, 88.62500',
      ),
    ).toBeVisible();

    await reportedCard
      .getByRole('link', {
        name: 'Open incident',
      })
      .click();

    await expect(page).toHaveURL(
      /\/playwright-soc-incident$/,
    );

    await expect(
      page.getByRole('heading', {
        name: 'SOS incident',
      }),
    ).toBeVisible();

    await expect(
      page.getByRole('button', {
        name:
          'Acknowledge incident',
      }),
    ).toBeVisible();

    await expect(
      page.locator(
        '.soc-timeline-event',
      ),
    ).toHaveCount(1);
  },
);

test('SOC detail follows the complete backend-driven lifecycle with required notes, responder selection, and timeline refresh',
  async ({ page }) => {
    const current =
      makeReportedIncident();

    const submissions:
      SubmittedLifecycleAction[] =
        [];

    await mockDetailRead(
      page,
      () => current,
    );

    await mockResponderList(page);

    const actions = [
      {
        path: 'acknowledge',
        expected:
          'REPORTED' as const,
        target:
          'ACKNOWLEDGED' as const,
      },
      {
        path: 'triage',
        expected:
          'ACKNOWLEDGED' as const,
        target:
          'TRIAGED' as const,
      },
      {
        path: 'assign',
        expected:
          'TRIAGED' as const,
        target:
          'ASSIGNED' as const,
      },
      {
        path: 'start-response',
        expected:
          'ASSIGNED' as const,
        target:
          'RESPONDING' as const,
      },
      {
        path: 'resolve',
        expected:
          'RESPONDING' as const,
        target:
          'RESOLVED' as const,
      },
      {
        path: 'close',
        expected:
          'RESOLVED' as const,
        target:
          'CLOSED' as const,
      },
    ];

    for (const action of actions) {
      await page.route(
        `**/api/v1/soc/incidents/${incidentIdA}/${action.path}`,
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

          expect(
            current.status,
          ).toBe(
            action.expected,
          );

          let body:
            | Record<
                string,
                unknown
              >
            | null = null;

          if (
            action.path !==
            'acknowledge'
          ) {
            body =
              route.request()
                .postDataJSON() as
                Record<
                  string,
                  unknown
                >;
          }

          submissions.push({
            action:
              action.path,
            body,
          });

          const note =
            typeof body?.note ===
            'string'
              ? body.note
              : null;

          const responderUserId =
            typeof body
              ?.responderUserId ===
            'string'
              ? body
                  .responderUserId
              : responderAUserId;

          advanceIncident(
            current,
            action.target,
            note,
            {
              responderUserId,
            },
          );

          await fulfillJson(
            route,
            {
              changed: true,
              incident:
                current,
            },
            201,
          );
        },
      );
    }

    await page.goto(
      detailHarnessPath,
    );

    await expect(
      page.getByRole('button', {
        name:
          'Acknowledge incident',
      }),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name:
          'Acknowledge incident',
      })
      .click();

    await expect(
      page.getByRole('heading', {
        name:
          'Complete manual triage',
      }),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name: 'Record triage',
      })
      .click();

    await expect(
      page.getByText(
        'Enter an operational note before recording this lifecycle action.',
      ),
    ).toBeVisible();

    expect(submissions)
      .toHaveLength(1);

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Manual triage completed.',
      );

    await page
      .getByRole('button', {
        name: 'Record triage',
      })
      .click();

    await expect(
      page.getByRole('heading', {
        name: 'Assign responder',
      }),
    ).toBeVisible();

    await page
      .getByLabel(
        'Active responder',
      )
      .selectOption(
        responderBUserId,
      );

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Responder B selected for this incident.',
      );

    await page
      .getByRole('button', {
        name: 'Assign responder',
      })
      .click();

    await expect(
      page.getByRole('heading', {
        name:
          'Record response start',
      }),
    ).toBeVisible();

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Response activity has started.',
      );

    await page
      .getByRole('button', {
        name: 'Start response',
      })
      .click();

    await expect(
      page.getByRole('heading', {
        name: 'Resolve incident',
      }),
    ).toBeVisible();

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Immediate incident response completed.',
      );

    await page
      .getByRole('button', {
        name: 'Mark resolved',
      })
      .click();

    await expect(
      page.getByRole('heading', {
        name: 'Close incident',
      }),
    ).toBeVisible();

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Operational closure review completed.',
      );

    await page
      .getByRole('button', {
        name: 'Close incident',
      })
      .click();

    await expect(
      page.getByRole('heading', {
        name: 'Lifecycle complete',
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Closed',
        {
          exact: true,
        },
      ).first(),
    ).toBeVisible();

    await expect(
      page.locator(
        '.soc-timeline-event',
      ),
    ).toHaveCount(7);

    await expect(
      page.getByText(
        'Resolved → Closed',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    expect(submissions)
      .toEqual([
        {
          action:
            'acknowledge',
          body: null,
        },
        {
          action: 'triage',
          body: {
            note:
              'Manual triage completed.',
          },
        },
        {
          action: 'assign',
          body: {
            responderUserId:
              responderBUserId,
            note:
              'Responder B selected for this incident.',
          },
        },
        {
          action:
            'start-response',
          body: {
            note:
              'Response activity has started.',
          },
        },
        {
          action: 'resolve',
          body: {
            note:
              'Immediate incident response completed.',
          },
        },
        {
          action: 'close',
          body: {
            note:
              'Operational closure review completed.',
          },
        },
      ]);
  },
);

test('409 conflict reloads the authoritative backend state instead of repeating a stale transition',
  async ({ page }) => {
    const current =
      makeIncidentAtStatus(
        'ACKNOWLEDGED',
      );

    await mockDetailRead(
      page,
      () => current,
    );

    await mockResponderList(page);

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}/triage`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        const body =
          route.request()
            .postDataJSON() as {
              note: string;
            };

        expect(body).toEqual({
          note:
            'Stale triage attempt.',
        });

        advanceIncident(
          current,
          'TRIAGED',
          'Triage was recorded by another SOC operator.',
          {
            actorUserId:
              otherOperatorUserId,
          },
        );

        await fulfillJson(
          route,
          {
            message:
              'Incident lifecycle transition is not allowed from the current status.',
          },
          409,
        );
      },
    );

    await page.goto(
      detailHarnessPath,
    );

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Stale triage attempt.',
      );

    await page
      .getByRole('button', {
        name: 'Record triage',
      })
      .click();

    await expect(
      page.getByText(
        'The backend rejected this lifecycle action',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name: 'Assign responder',
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Triage was recorded by another SOC operator.',
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Acknowledged → Triaged',
        {
          exact: true,
        },
      ),
    ).toBeVisible();
  },
);

test('lost lifecycle response is reported as uncertain rather than falsely claiming failure',
  async ({ page }) => {
    const current =
      makeIncidentAtStatus(
        'ACKNOWLEDGED',
      );

    await mockDetailRead(
      page,
      () => current,
    );

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}/triage`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        await route.abort(
          'failed',
        );
      },
    );

    await page.goto(
      detailHarnessPath,
    );

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Network uncertainty test.',
      );

    await page
      .getByRole('button', {
        name: 'Record triage',
      })
      .click();

    await expect(
      page.getByText(
        'The platform did not confirm whether the lifecycle action was recorded.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name:
          'Complete manual triage',
      }),
    ).toBeVisible();
  },
);

test('confirmed mutation followed by refresh failure remains explicitly confirmed',
  async ({ page }) => {
    const current =
      makeIncidentAtStatus(
        'ACKNOWLEDGED',
      );

    let failNextDetailRead =
      false;

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}`,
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
          failNextDetailRead
        ) {
          failNextDetailRead =
            false;

          await route.abort(
            'failed',
          );
          return;
        }

        await fulfillJson(
          route,
          current,
        );
      },
    );

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}/triage`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        const body =
          route.request()
            .postDataJSON() as {
              note: string;
            };

        advanceIncident(
          current,
          'TRIAGED',
          body.note,
        );

        failNextDetailRead =
          true;

        await fulfillJson(
          route,
          {
            changed: true,
            incident:
              current,
          },
          201,
        );
      },
    );

    await page.goto(
      detailHarnessPath,
    );

    await page
      .getByLabel(
        'Operational note',
      )
      .fill(
        'Confirmed mutation test.',
      );

    await page
      .getByRole('button', {
        name: 'Record triage',
      })
      .click();

    await expect(
      page.getByText(
        'The backend confirmed the lifecycle action, but the updated incident detail could not be loaded.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();
  },
);

test('Tourist dashboard presents assigned workflow as in progress',
  async ({ page }) => {
    const assigned =
      makeIncidentAtStatus(
        'ASSIGNED',
      );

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
          [assigned],
        );
      },
    );

    await page.goto(
      '/playwright-sos',
    );

    await expect(
      page.getByText(
        'In progress',
        {
          exact: true,
        },
      ),
    ).toBeVisible();
  },
);
