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

const corsHeaders = {
  'Access-Control-Allow-Origin':
    'http://localhost:3000',
  'Access-Control-Allow-Headers':
    'authorization,content-type',
  'Access-Control-Allow-Methods':
    'GET,POST,PATCH,OPTIONS',
};

type TestPriority =
  | 'CRITICAL'
  | 'HIGH'
  | 'MEDIUM'
  | 'STANDARD'
  | 'UNKNOWN';

interface TestPriorityReason {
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
}

interface TestPriorityOverride {
  priority: TestPriority;
  reason: string;
  overriddenByUserId: string;
  overriddenAt: string;
}

interface TestPriorityView {
  computedPriority: TestPriority;
  effectivePriority: TestPriority;
  reasons: TestPriorityReason[];
  signals: Array<
    Record<string, unknown>
  >;
  rulesetVersion: string | null;
  evaluatedAt: string | null;
  override:
    TestPriorityOverride | null;
}

interface TestPriorityEvent {
  id: string;
  eventType:
    | 'EVALUATED'
    | 'OVERRIDE_SET'
    | 'OVERRIDE_CLEARED';
  trigger:
    | 'SOS_CREATED'
    | 'RISK_ZONE_CHANGED'
    | 'OPERATOR_OVERRIDE'
    | 'OVERRIDE_CLEARED'
    | 'MANUAL_RECALCULATION';
  actorUserId: string | null;
  computedPriority: TestPriority;
  effectivePriority: TestPriority;
  reasons: TestPriorityReason[];
  signals: Array<
    Record<string, unknown>
  >;
  rulesetVersion: string | null;
  overridePriority:
    TestPriority | null;
  actionReason: string | null;
  createdAt: string;
}

interface TestIncident {
  id: string;
  clientRequestId: string;
  incidentType: 'SOS';
  status: 'REPORTED';
  responderStatus: null;
  location: {
    latitude: number;
    longitude: number;
    accuracyM: number;
    capturedAt: string;
    source: 'SOS_SUBMISSION';
  };
  acknowledgement: null;
  createdAt: string;
  updatedAt: string;
  touristUserId: string;
  priority: TestPriorityView;
  assignment: null;
  resolvedAt: null;
  closedAt: null;
  allowedNextActions: [
    'ACKNOWLEDGE',
  ];
  timeline: Array<{
    id: string;
    actorUserId: string;
    previousStatus: null;
    newStatus: 'REPORTED';
    note: null;
    createdAt: string;
  }>;
  priorityHistory:
    TestPriorityEvent[];
  feedback: null;
  assignmentHistory: [];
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

function makePriority(
  priority: TestPriority,
): TestPriorityView {
  const highZone =
    priority === 'HIGH';

  return {
    computedPriority: priority,
    effectivePriority: priority,
    reasons: [
      {
        code:
          priority === 'UNKNOWN'
            ? 'NO_USABLE_LOCATION'
            : highZone
              ? 'INSIDE_HIGH_RISK_ZONE'
              : 'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
        message:
          priority === 'UNKNOWN'
            ? 'The incident does not have a usable location for deterministic geographic priority evaluation.'
            : highZone
              ? 'The incident location is inside an active high-severity risk zone.'
              : `Deterministic test reason for ${priority.toLowerCase()} priority.`,
        riskZoneId:
          highZone
            ? '94000000-0000-4000-8000-000000000001'
            : null,
        riskZoneName:
          highZone
            ? 'Stage 11 test risk zone'
            : null,
        riskZoneSeverity:
          highZone
            ? 'HIGH'
            : null,
      },
    ],
    signals: [],
    rulesetVersion:
      'STAGE11_V1',
    evaluatedAt:
      '2026-09-14T07:00:05.000Z',
    override: null,
  };
}

function makeIncident(
  id: string,
  createdAt: string,
  priority: TestPriority,
): TestIncident {
  const priorityView =
    makePriority(priority);

  return {
    id,
    clientRequestId:
      `${id.slice(0, 8)}-1000-4000-8000-000000000001`,
    incidentType: 'SOS',
    status: 'REPORTED',
    responderStatus: null,
    location: {
      latitude: 27.325,
      longitude: 88.625,
      accuracyM: 8,
      capturedAt: createdAt,
      source: 'SOS_SUBMISSION',
    },
    acknowledgement: null,
    createdAt,
    updatedAt: createdAt,
    touristUserId,
    priority: priorityView,
    assignment: null,
    resolvedAt: null,
    closedAt: null,
    allowedNextActions: [
      'ACKNOWLEDGE',
    ],
    timeline: [
      {
        id: `${id}-reported`,
        actorUserId:
          touristUserId,
        previousStatus: null,
        newStatus: 'REPORTED',
        note: null,
        createdAt,
      },
    ],
    feedback: null,
    assignmentHistory: [],
    priorityHistory: [
      {
        id: `${id}-priority-created`,
        eventType: 'EVALUATED',
        trigger: 'SOS_CREATED',
        actorUserId: null,
        computedPriority:
          priority,
        effectivePriority:
          priority,
        reasons:
          priorityView.reasons,
        signals: [],
        rulesetVersion:
          'STAGE11_V1',
        overridePriority: null,
        actionReason: null,
        createdAt:
          '2026-09-14T07:00:05.000Z',
      },
    ],
  };
}

async function routeQueue(
  page: Page,
  incidents: TestIncident[],
) {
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
        incidents,
      );
    },
  );
}

test(
  'SOC queue keeps newest-first as the default while providing explicit priority filter and sort',
  async ({ page }) => {
    const critical =
      makeIncident(
        incidentIdA,
        '2026-09-14T07:00:00.000Z',
        'CRITICAL',
      );

    const medium =
      makeIncident(
        incidentIdB,
        '2026-09-14T07:01:00.000Z',
        'MEDIUM',
      );

    const newestStandard =
      makeIncident(
        incidentIdC,
        '2026-09-14T07:02:00.000Z',
        'STANDARD',
      );

    await routeQueue(
      page,
      [
        critical,
        medium,
        newestStandard,
      ],
    );

    await page.goto(
      queueHarnessPath,
    );

    const queueTimestamps =
      page.locator(
        '.soc-incident-card__timestamp',
      );

    await expect(
      queueTimestamps,
    ).toHaveCount(3);

    for (
      let index = 0;
      index < 3;
      index += 1
    ) {
      await expect(
        queueTimestamps.nth(index),
      ).toBeVisible();
    }

    await expect(
      page.getByLabel('Sort'),
    ).toHaveValue('NEWEST');

    await expect(
      page.locator(
        '.soc-incident-card .incident-priority',
      ),
    ).toHaveText([
      'Priority: Standard',
      'Priority: Medium',
      'Priority: Critical',
    ]);

    await page
      .getByLabel(
        'Priority filter',
      )
      .selectOption(
        'CRITICAL',
      );

    await expect(
      page.locator(
        '.soc-incident-card',
      ),
    ).toHaveCount(1);

    await expect(
      page.locator(
        '.soc-incident-card',
      ),
    ).toContainText(
      incidentIdA,
    );

    await page
      .getByLabel(
        'Priority filter',
      )
      .selectOption(
        'ALL',
      );

    await page
      .getByLabel('Sort')
      .selectOption(
        'PRIORITY',
      );

    await expect(
      page.locator(
        '.soc-incident-card .incident-priority',
      ),
    ).toHaveText([
      'Priority: Critical',
      'Priority: Medium',
      'Priority: Standard',
    ]);
  },
);

test(
  'SOC incident detail explains priority and records set and clear overrides independently of lifecycle triage',
  async ({ page }) => {
    const current =
      makeIncident(
        incidentIdA,
        '2026-09-14T07:00:00.000Z',
        'HIGH',
      );

    current.priority.signals = [
      {
        code:
          'REPEATED_SOS_BURST',
        message:
          'At least three distinct SOS incidents were submitted by this tourist account within ten minutes. Review for repeated or duplicate emergency reporting; this signal does not reduce or suppress incident priority.',
        observedIncidentCount: 3,
        threshold: 3,
        windowMinutes: 10,
      },
    ];

    current.priorityHistory[0]
      .signals =
        current.priority.signals;

    const submittedBodies:
      Array<Record<string, unknown>> =
        [];

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}/priority-override`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        expect(
          route.request().method(),
        ).toBe('PATCH');

        expect(
          route.request()
            .headers()
            .authorization,
        ).toBe(
          `Bearer ${socToken}`,
        );

        const body =
          route.request()
            .postDataJSON() as
            Record<string, unknown>;

        submittedBodies.push(body);

        const changedAt =
          submittedBodies.length === 1
            ? '2026-09-14T07:05:00.000Z'
            : '2026-09-14T07:06:00.000Z';

        if (
          body.priority ===
          'CRITICAL'
        ) {
          current.priority
            .effectivePriority =
              'CRITICAL';

          current.priority.override = {
            priority: 'CRITICAL',
            reason:
              body.reason as string,
            overriddenByUserId:
              operatorUserId,
            overriddenAt:
              changedAt,
          };

          current.priorityHistory.push(
            {
              id:
                `${incidentIdA}-override-set`,
              eventType:
                'OVERRIDE_SET',
              trigger:
                'OPERATOR_OVERRIDE',
              actorUserId:
                operatorUserId,
              computedPriority:
                'HIGH',
              effectivePriority:
                'CRITICAL',
              reasons:
                current.priority.reasons,
              signals:
                current.priority.signals,
              rulesetVersion:
                'STAGE11_V1',
              overridePriority:
                'CRITICAL',
              actionReason:
                body.reason as string,
              createdAt:
                changedAt,
            },
          );
        } else {
          expect(
            body.priority,
          ).toBeNull();

          current.priority
            .effectivePriority =
              current.priority
                .computedPriority;

          current.priority.override =
            null;

          current.priorityHistory.push(
            {
              id:
                `${incidentIdA}-override-cleared`,
              eventType:
                'OVERRIDE_CLEARED',
              trigger:
                'OVERRIDE_CLEARED',
              actorUserId:
                operatorUserId,
              computedPriority:
                'HIGH',
              effectivePriority:
                'HIGH',
              reasons:
                current.priority.reasons,
              signals:
                current.priority.signals,
              rulesetVersion:
                'STAGE11_V1',
              overridePriority: null,
              actionReason:
                body.reason as string,
              createdAt:
                changedAt,
            },
          );
        }

        await fulfillJson(
          route,
          {
            changed: true,
            incident: current,
          },
        );
      },
    );

    await page.route(
      `**/api/v1/soc/incidents/${incidentIdA}`,
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        await fulfillJson(
          route,
          current,
        );
      },
    );

    await page.goto(
      detailHarnessPath,
    );

    await expect(
      page.getByRole(
        'heading',
        {
          name:
            'Incident priority',
        },
      ),
    ).toBeVisible();

    await expect(
      page.locator(
        '.soc-incident-priority-panel__heading .incident-priority',
      ),
    ).toHaveText(
      'Priority: High',
    );

    await expect(
      page.getByText(
        'The incident location is inside an active high-severity risk zone.',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'this signal does not reduce or suppress incident priority.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await page
      .getByLabel(
        'Priority override',
        {
          exact: true,
        },
      )
      .selectOption(
        'CRITICAL',
      );

    await page
      .getByLabel(
        'Override action reason',
      )
      .fill(
        'Confirmed operational evidence requires immediate escalation.',
      );

    await page
      .getByRole(
        'button',
        {
          name:
            'Apply priority override',
        },
      )
      .click();

    await expect(
      page.locator(
        '.soc-incident-priority-panel__heading .incident-priority',
      ),
    ).toHaveText(
      'Priority: Critical',
    );

    await expect(
      page.locator(
        '.soc-priority-override__current',
      ),
    ).toContainText(
      'Confirmed operational evidence requires immediate escalation.',
    );

    expect(
      submittedBodies[0],
    ).toEqual({
      priority: 'CRITICAL',
      reason:
        'Confirmed operational evidence requires immediate escalation.',
    });

    await page
      .getByLabel(
        'Override action reason',
      )
      .fill(
        'Override no longer required after operational review.',
      );

    await page
      .getByRole(
        'button',
        {
          name:
            'Clear priority override',
        },
      )
      .click();

    await expect(
      page.locator(
        '.soc-incident-priority-panel__heading .incident-priority',
      ),
    ).toHaveText(
      'Priority: High',
    );

    await expect(
      page.getByText(
        'No operator override is active.',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    expect(
      submittedBodies[1],
    ).toEqual({
      priority: null,
      reason:
        'Override no longer required after operational review.',
    });

    await expect(
      page.locator(
        '.soc-priority-history li',
      ),
    ).toHaveCount(3);

    await expect(
      page.getByText(
        'Operator override set',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Operator override cleared',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole(
        'heading',
        {
          name:
            'Acknowledge incident',
        },
      ),
    ).toBeVisible();
  },
);
