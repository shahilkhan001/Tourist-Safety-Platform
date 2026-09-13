import {
  expect,
  test,
  type Page,
  type Route,
} from '@playwright/test';

const harnessPath =
  '/playwright-soc-map';

const socToken =
  'stage7-soc-playwright-token';

const incidentIdA =
  '94000000-0000-4000-8000-000000000001';

const incidentIdB =
  '94000000-0000-4000-8000-000000000002';

const incidentIdC =
  '94000000-0000-4000-8000-000000000003';

const touristUserId =
  '95000000-0000-4000-8000-000000000001';

const responderUserId =
  '95000000-0000-4000-8000-000000000002';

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

interface TestSocIncident {
  id: string;
  clientRequestId: string;
  incidentType: 'SOS';
  status: TestIncidentStatus;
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

function makeIncident({
  id,
  status,
  latitude,
  longitude,
}: {
  id: string;
  status: TestIncidentStatus;
  latitude?: number;
  longitude?: number;
}): TestSocIncident {
  const acknowledged =
    status !== 'REPORTED';

  const assigned = [
    'ASSIGNED',
    'RESPONDING',
    'RESOLVED',
    'CLOSED',
  ].includes(status);

  const resolved = [
    'RESOLVED',
    'CLOSED',
  ].includes(status);

  const closed =
    status === 'CLOSED';

  const hasLocation =
    latitude !== undefined &&
    longitude !== undefined;

  return {
    id,
    clientRequestId:
      `${id.slice(0, -1)}9`,
    incidentType: 'SOS',
    status,
    location: hasLocation
      ? {
          latitude,
          longitude,
          accuracyM: 12,
          capturedAt:
            '2026-09-07T07:00:00.000Z',
          source:
            'SOS_SUBMISSION',
        }
      : null,
    acknowledgement: acknowledged
      ? {
          acknowledgedAt:
            '2026-09-07T07:01:00.000Z',
          acknowledgedByUserId:
            '95000000-0000-4000-8000-000000000003',
        }
      : null,
    createdAt:
      '2026-09-07T07:00:00.000Z',
    updatedAt:
      '2026-09-07T07:06:00.000Z',
    touristUserId,
    assignment: assigned
      ? {
          responderUserId,
          assignedAt:
            '2026-09-07T07:03:00.000Z',
        }
      : null,
    resolvedAt: resolved
      ? '2026-09-07T07:05:00.000Z'
      : null,
    closedAt: closed
      ? '2026-09-07T07:06:00.000Z'
      : null,
    allowedNextActions:
      allowedNextActions(status),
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

async function mockIncidentList(
  page: Page,
  getIncidents:
    () => TestSocIncident[],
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
        getIncidents(),
      );
    },
  );
}

test(
  'signed-out production SOC map remains protected',
  async ({ page }) => {
    await page.goto('/soc/map');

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

test(
  'operational map preserves active located and unlocated incidents while excluding completed records',
  async ({ page }) => {
    const reported =
      makeIncident({
        id: incidentIdA,
        status: 'REPORTED',
        latitude: 27.325,
        longitude: 88.625,
      });

    const responding =
      makeIncident({
        id: incidentIdB,
        status: 'RESPONDING',
      });

    const closed =
      makeIncident({
        id: incidentIdC,
        status: 'CLOSED',
        latitude: 26.145,
        longitude: 91.736,
      });

    responding.createdAt =
      '2026-09-07T06:32:00.000Z';
    reported.createdAt =
      '2026-09-07T06:31:00.000Z';
    closed.createdAt =
      '2026-09-07T06:30:00.000Z';

    await mockIncidentList(
      page,
      () => [
        closed,
        responding,
        reported,
      ],
    );

    await page.goto(harnessPath);

    await expect(
      page.getByRole('heading', {
        name:
          'Operational incident map',
      }),
    ).toBeVisible();

    const incidentFilter =
      page.getByLabel(
        'Incident filter',
      );

    await expect(
      incidentFilter,
    ).toHaveValue(
      'ACTIVE_LIFECYCLE',
    );

    const mapFilter =
      page.getByLabel(
        'Map filter',
      );

    await expect(
      incidentFilter.locator(
        'option[value="COMPLETED"]',
      ),
    ).toHaveCount(0);

    await expect(
      incidentFilter.locator(
        'option[value="RESOLVED"]',
      ),
    ).toHaveCount(0);

    await expect(
      incidentFilter.locator(
        'option[value="CLOSED"]',
      ),
    ).toHaveCount(0);

    await expect(
      mapFilter.locator(
        'option[value="COMPLETED"]',
      ),
    ).toHaveCount(0);

    await expect(
      mapFilter.locator(
        'option[value="RESOLVED"]',
      ),
    ).toHaveCount(0);

    await expect(
      mapFilter.locator(
        'option[value="CLOSED"]',
      ),
    ).toHaveCount(0);

    await incidentFilter.selectOption(
      'REPORTED',
    );

    await expect(
      mapFilter,
    ).toHaveValue(
      'REPORTED',
    );

    await expect(
      page.locator(
        '.soc-map-record .incident-status',
      ),
    ).toHaveText([
      'Received',
    ]);

    await mapFilter.selectOption(
      'RESPONDING',
    );

    await expect(
      incidentFilter,
    ).toHaveValue(
      'RESPONDING',
    );

    await mapFilter.selectOption(
      'ACTIVE_LIFECYCLE',
    );

    await expect(
      page.getByTestId(
        'soc-map-test-placeholder',
      ),
    ).toBeVisible();

    await expect(
      page.locator(
        '.soc-map-record .incident-status',
      ),
    ).toHaveText([
      'Response in progress',
      'Received',
    ]);

    const summary =
      page.locator(
        '.soc-map-summary',
      );

    await expect(
      summary
        .getByRole('button', {
          name: /^All active\b/,
        })
        .locator('strong'),
    ).toHaveText('2');

    await expect(
      summary
        .getByRole('button', {
          name: /^Mapped\b/,
        })
        .locator('strong'),
    ).toHaveText('1');

    await expect(
      summary
        .getByRole('button', {
          name: /^Unmapped\b/,
        })
        .locator('strong'),
    ).toHaveText('1');

    const legend =
      page.locator(
        '.soc-map-legend',
      );

    await expect(
      legend.getByText(
        'Received',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      legend.getByText(
        'Acknowledged',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      legend.getByText(
        'Triaged',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      legend.getByText(
        'Responder assigned',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      legend.getByText(
        'Response in progress',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      legend.getByText(
        'Resolved',
        {
          exact: true,
        },
      ),
    ).toHaveCount(0);

    await expect(
      legend.getByText(
        'Closed',
        {
          exact: true,
        },
      ),
    ).toHaveCount(0);

    await expect(
      page.locator(
        '.soc-map-record',
      ),
    ).toHaveCount(2);

    await expect(
      page.locator(
        '.soc-map-record',
      ).filter({
        hasText: incidentIdC,
      }),
    ).toHaveCount(0);

    const selected =
      page.locator(
        '.soc-map-selection',
      );

    await expect(
      selected.getByText(
        incidentIdA,
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      selected.getByText(
        '27.32500, 88.62500',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      selected.getByRole('link', {
        name:
          'Open incident detail',
      }),
    ).toHaveAttribute(
      'href',
      '/playwright-soc-incident',
    );

    const unlocatedRecord =
      page.locator(
        '.soc-map-record',
      ).filter({
        hasText: incidentIdB,
      });

    await expect(
      unlocatedRecord.getByText(
        'No location snapshot available — incident remains operationally visible.',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await unlocatedRecord
      .getByRole('button', {
        name: 'Select record',
      })
      .click();

    await expect(
      selected.getByText(
        incidentIdB,
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      selected.getByText(
        'No location snapshot available',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Marker position is not live tourist or responder tracking.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

  },
);

test(
  'failed initial incident load cannot masquerade as a confirmed empty operational view',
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
              'Temporary test failure',
          },
          503,
        );
      },
    );

    await page.goto(harnessPath);

    await expect(
      page.locator(
        '.sos-message--error[role="alert"]',
      ),
    ).toContainText(
      'The operational incident data could not be loaded.',
    );

    await expect(
      page.locator(
        '.soc-map-summary',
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

    await expect(
      page.getByText(
        'Incident selection is unavailable until operational records load successfully.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();
  },
);

test(
  'a successful empty load is presented as an explicitly confirmed empty platform view',
  async ({ page }) => {
    await mockIncidentList(
      page,
      () => [],
    );

    await page.goto(harnessPath);

    const summary =
      page.locator(
        '.soc-map-summary',
      );

    await expect(
      summary,
    ).toBeVisible();

    await expect(
      summary.locator('strong'),
    ).toHaveText([
      '0',
      '0',
      '0',
    ]);

    await expect(
      page.getByText(
        'No active SOS incidents',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'An empty operational map is not a claim that no real-world emergency or hazard exists.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();
  },
);

test(
  'refresh replaces the operational snapshot with newly persisted incident data',
  async ({ page }) => {
    const first =
      makeIncident({
        id: incidentIdA,
        status: 'REPORTED',
        latitude: 27.325,
        longitude: 88.625,
      });

    const second =
      makeIncident({
        id: incidentIdB,
        status: 'ACKNOWLEDGED',
      });

    let refreshed = false;

    await mockIncidentList(
      page,
      () =>
        refreshed
          ? [
              first,
              second,
            ]
          : [first],
    );

    await page.goto(harnessPath);

    await expect(
      page.locator(
        '.soc-map-record',
      ),
    ).toHaveCount(1);

    refreshed = true;

    await page
      .getByRole('button', {
        name:
          'Refresh incidents',
      })
      .click();

    await expect(
      page.locator(
        '.soc-map-record',
      ),
    ).toHaveCount(2);

    const summary =
      page.locator(
        '.soc-map-summary',
      );

    await expect(
      summary
        .getByRole('button', {
          name: /^All active\b/,
        })
        .locator('strong'),
    ).toHaveText('2');

    await expect(
      summary
        .getByRole('button', {
          name: /^Unmapped\b/,
        })
        .locator('strong'),
    ).toHaveText('1');

    await expect(
      page.getByText(
        incidentIdB,
        {
          exact: true,
        },
      ).first(),
    ).toBeVisible();
  },
);
