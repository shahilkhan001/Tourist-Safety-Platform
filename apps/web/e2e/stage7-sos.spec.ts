import {
  expect,
  test,
  type Page,
  type Route,
} from '@playwright/test';

const touristHarnessPath =
  '/playwright-sos';

const socHarnessPath =
  '/playwright-soc';

const touristToken =
  'stage7-tourist-playwright-token';

const socToken =
  'stage7-soc-playwright-token';

const incidentIdA =
  '91000000-0000-4000-8000-000000000001';

const incidentIdB =
  '91000000-0000-4000-8000-000000000002';

const touristUserId =
  '92000000-0000-4000-8000-000000000001';

const acknowledgedByUserId =
  '92000000-0000-4000-8000-000000000002';

const createdAtA =
  '2026-09-06T12:00:00.000Z';

const createdAtB =
  '2026-09-06T12:05:00.000Z';

const corsHeaders = {
  'Access-Control-Allow-Origin':
    'http://localhost:3000',
  'Access-Control-Allow-Headers':
    'authorization,content-type',
  'Access-Control-Allow-Methods':
    'GET,POST,OPTIONS',
};

interface TestSosLocation {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
  source:
    | 'SOS_SUBMISSION'
    | 'CURRENT_LOCATION';
}

interface TestIncident {
  id: string;
  clientRequestId: string;
  incidentType: 'SOS';
  status:
    | 'REPORTED'
    | 'ACKNOWLEDGED';
  location:
    | TestSosLocation
    | null;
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
    signals: Array<
      Record<string, unknown>
    >;
    rulesetVersion: 'STAGE11_V1';
    evaluatedAt: string;
    override: null;
  };
}

interface SubmittedSosBody {
  clientRequestId: string;
  location?: {
    latitude: number;
    longitude: number;
    accuracyM: number;
    capturedAt: string;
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

function makeIncident({
  id = incidentIdA,
  clientRequestId =
    '93000000-0000-4000-8000-000000000001',
  status = 'REPORTED',
  location = null,
  createdAt = createdAtA,
}: {
  id?: string;
  clientRequestId?: string;
  status?:
    | 'REPORTED'
    | 'ACKNOWLEDGED';
  location?:
    | TestSosLocation
    | null;
  createdAt?: string;
} = {}): TestIncident {
  return {
    id,
    clientRequestId,
    incidentType: 'SOS',
    status,
    location,
    acknowledgement:
      status === 'ACKNOWLEDGED'
        ? {
            acknowledgedAt:
              '2026-09-06T12:10:00.000Z',
            acknowledgedByUserId,
          }
        : null,
    createdAt,
    updatedAt:
      status === 'ACKNOWLEDGED'
        ? '2026-09-06T12:10:00.000Z'
        : createdAt,
  };
}

function makeSocIncident(
  options: Parameters<
    typeof makeIncident
  >[0] = {},
): TestSocIncident {
  const incident =
    makeIncident(options);

  return {
    ...incident,
    touristUserId,
    priority: {
      computedPriority: 'UNKNOWN',
      effectivePriority: 'UNKNOWN',
      reasons: [
        {
          code:
            incident.location
              ? 'OUTSIDE_PLATFORM_COVERAGE'
              : 'NO_USABLE_LOCATION',
          message:
            incident.location
              ? 'The incident location is outside confirmed platform coverage.'
              : 'The incident does not have a usable location for deterministic geographic priority evaluation.',
          riskZoneId: null,
          riskZoneName: null,
          riskZoneSeverity: null,
        },
      ],
      signals: [],
      rulesetVersion:
        'STAGE11_V1',
      evaluatedAt:
        incident.createdAt,
      override: null,
    },
  };
}

async function mockTouristIncidentList(
  page: Page,
  incidents: TestIncident[],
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
        incidents,
      );
    },
  );
}

async function installSuccessfulEmergencyLocation(
  page: Page,
  {
    latitude,
    longitude,
    accuracy,
  }: {
    latitude: number;
    longitude: number;
    accuracy: number;
  },
) {
  await page.addInitScript(
    ({
      latitude,
      longitude,
      accuracy,
    }) => {
      Object.defineProperty(
        navigator,
        'geolocation',
        {
          configurable: true,
          value: {
            getCurrentPosition(
              success:
                PositionCallback,
            ) {
              queueMicrotask(() => {
                success({
                  coords: {
                    latitude,
                    longitude,
                    accuracy,
                    altitude: null,
                    altitudeAccuracy:
                      null,
                    heading: null,
                    speed: null,
                    toJSON() {
                      return {};
                    },
                  },
                  timestamp:
                    Date.now(),
                  toJSON() {
                    return {};
                  },
                });
              });
            },
            watchPosition() {
              return 1;
            },
            clearWatch() {},
          },
        },
      );
    },
    {
      latitude,
      longitude,
      accuracy,
    },
  );
}

async function installFailedEmergencyLocation(
  page: Page,
) {
  await page.addInitScript(() => {
    Object.defineProperty(
      navigator,
      'geolocation',
      {
        configurable: true,
        value: {
          getCurrentPosition(
            _success:
              PositionCallback,
            error:
              PositionErrorCallback,
          ) {
            queueMicrotask(() => {
              error({
                code: 1,
                message:
                  'Permission denied by Stage 7 test.',
                PERMISSION_DENIED: 1,
                POSITION_UNAVAILABLE: 2,
                TIMEOUT: 3,
              });
            });
          },
          watchPosition() {
            return 1;
          },
          clearWatch() {},
        },
      },
    );
  });
}

test('SOS requires a second deliberate confirmation before any emergency POST',
  async ({ page }) => {
    await mockTouristIncidentList(
      page,
      [],
    );

    let sosPostCount = 0;

    await page.route(
      '**/api/v1/sos',
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        if (
          route.request().method() ===
          'POST'
        ) {
          sosPostCount += 1;
        }

        await fulfillJson(
          route,
          {},
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await expect(
      page.getByRole(
        'button',
        {
          name:
            'SOS Start emergency report',
        },
      ),
    ).toBeVisible();

    await page
      .getByRole(
        'button',
        {
          name:
            'SOS Start emergency report',
        },
      )
      .click();

    await expect(
      page.getByRole(
        'heading',
        {
          name: 'Send this SOS now?',
        },
      ),
    ).toBeVisible();

    expect(sosPostCount).toBe(0);

    await page
      .getByRole(
        'button',
        {
          name: 'Cancel',
        },
      )
      .click();

    await expect(
      page.getByRole(
        'heading',
        {
          name: 'Send this SOS now?',
        },
      ),
    ).not.toBeVisible();

    expect(sosPostCount).toBe(0);
  },
);

test('confirmed SOS attaches a fresh browser location and shows persisted confirmation',
  async ({ page }) => {
    await mockTouristIncidentList(
      page,
      [],
    );

    await installSuccessfulEmergencyLocation(
      page,
      {
        latitude: 27.325,
        longitude: 88.625,
        accuracy: 8,
      },
    );

    let submitted:
      | SubmittedSosBody
      | null = null;

    await page.route(
      '**/api/v1/sos',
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

        submitted =
          route.request()
            .postDataJSON() as
            SubmittedSosBody;

        const incident =
          makeIncident({
            clientRequestId:
              submitted
                .clientRequestId,
            location: {
              latitude:
                submitted.location
                  ?.latitude ??
                0,
              longitude:
                submitted.location
                  ?.longitude ??
                0,
              accuracyM:
                submitted.location
                  ?.accuracyM ??
                0,
              capturedAt:
                submitted.location
                  ?.capturedAt ??
                createdAtA,
              source:
                'SOS_SUBMISSION',
            },
          });

        await fulfillJson(
          route,
          {
            created: true,
            incident,
          },
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await page
      .getByRole(
        'button',
        {
          name:
            'SOS Start emergency report',
        },
      )
      .click();

    await page
      .getByRole(
        'button',
        {
          name:
            'Confirm and send SOS',
        },
      )
      .click();

    await expect(
      page.getByText(
        'SOS received by the platform.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    expect(submitted).not.toBeNull();

    expect(
      (submitted as SubmittedSosBody | null)?.location,
    ).toMatchObject({
      latitude: 27.325,
      longitude: 88.625,
      accuracyM: 8,
    });

    await expect(
      page.getByText(
        'This does not mean an external responder has been dispatched.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();
  },
);

test('location failure does not block SOS submission',
  async ({ page }) => {
    await mockTouristIncidentList(
      page,
      [],
    );

    await installFailedEmergencyLocation(
      page,
    );

    let submitted:
      | SubmittedSosBody
      | null = null;

    await page.route(
      '**/api/v1/sos',
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        submitted =
          route.request()
            .postDataJSON() as
            SubmittedSosBody;

        await fulfillJson(
          route,
          {
            created: true,
            incident:
              makeIncident({
                clientRequestId:
                  submitted
                    .clientRequestId,
                location: null,
              }),
          },
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await page
      .getByRole(
        'button',
        {
          name:
            'SOS Start emergency report',
        },
      )
      .click();

    await page
      .getByRole(
        'button',
        {
          name:
            'Confirm and send SOS',
        },
      )
      .click();

    await expect(
      page.getByText(
        'SOS received by the platform.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    expect(submitted).not.toBeNull();

    expect(
      (submitted as SubmittedSosBody | null)?.location,
    ).toBeUndefined();

  },
);

test('a retry after a lost response reuses the same request ID and reports the existing SOS',
  async ({ page }) => {
    await mockTouristIncidentList(
      page,
      [],
    );

    await installFailedEmergencyLocation(
      page,
    );

    const requestIds:
      string[] = [];

    let postCount = 0;

    await page.route(
      '**/api/v1/sos',
      async (route) => {
        if (
          await fulfillOptions(route)
        ) {
          return;
        }

        const body =
          route.request()
            .postDataJSON() as
            SubmittedSosBody;

        requestIds.push(
          body.clientRequestId,
        );

        postCount += 1;

        if (postCount === 1) {
          await route.abort(
            'failed',
          );
          return;
        }

        await fulfillJson(
          route,
          {
            created: false,
            incident:
              makeIncident({
                clientRequestId:
                  body.clientRequestId,
              }),
          },
        );
      },
    );

    await page.goto(
      touristHarnessPath,
    );

    await page
      .getByRole(
        'button',
        {
          name:
            'SOS Start emergency report',
        },
      )
      .click();

    await page
      .getByRole(
        'button',
        {
          name:
            'Confirm and send SOS',
        },
      )
      .click();

    await expect(
      page.getByText(
        'confirmation response was not received',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await page
      .getByRole(
        'button',
        {
          name:
            'Confirm and send SOS',
        },
      )
      .click();

    await expect(
      page.getByText(
        'already been received by the platform',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    expect(requestIds)
      .toHaveLength(2);

    expect(requestIds[0])
      .toBe(requestIds[1]);
  },
);

test('Tourist dashboard presents acknowledged workflow as in progress',
  async ({ page }) => {
    await mockTouristIncidentList(
      page,
      [
        makeIncident({
          status:
            'ACKNOWLEDGED',
        }),
      ],
    );

    await page.goto(
      touristHarnessPath,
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

test('SOC renders persisted queue and acknowledges a reported SOS',
  async ({ page }) => {
    const reported =
      makeSocIncident({
        id: incidentIdA,
        clientRequestId:
          '93000000-0000-4000-8000-000000000001',
        status:
          'REPORTED',
        createdAt:
          createdAtA,
        location: {
          latitude: 27.325,
          longitude: 88.625,
          accuracyM: 8,
          capturedAt:
            '2026-09-06T11:59:50.000Z',
          source:
            'SOS_SUBMISSION',
        },
      });

    const acknowledged =
      makeSocIncident({
        id: incidentIdB,
        clientRequestId:
          '93000000-0000-4000-8000-000000000002',
        status:
          'ACKNOWLEDGED',
        createdAt:
          createdAtB,
      });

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
            reported,
            acknowledged,
          ],
        );
      },
    );

    await page.route(
      /\/api\/v1\/soc\/incidents\/[^/]+\/acknowledge$/,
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
          {
            changed: true,
            incident: {
              ...reported,
              status:
                'ACKNOWLEDGED',
              acknowledgement: {
                acknowledgedAt:
                  '2026-09-06T12:12:00.000Z',
                acknowledgedByUserId,
              },
              updatedAt:
                '2026-09-06T12:12:00.000Z',
            },
          },
          201,
        );
      },
    );

    await page.goto(
      socHarnessPath,
    );

    await expect(
      page
        .getByRole('button', {
          name:
            /Awaiting acknowledgement/,
        })
        .locator('strong'),
    ).toHaveText('1');

    const reportedCard =
      page.locator(
        '.soc-incident-card--reported',
      );

    await expect(
      reportedCard,
    ).toHaveCount(1);

    await expect(
      reportedCard.getByText(
        '27.32500, 88.62500',
      ),
    ).toBeVisible();

    await reportedCard
      .getByRole(
        'button',
        {
          name:
            'Acknowledge SOS',
        },
      )
      .click();

    await expect(
      page.locator(
        '.soc-incident-queue > .sos-message--success',
      ),
    ).toHaveCount(0);

    await expect(
      page.locator(
        '.soc-incident-card--reported',
      ),
    ).toHaveCount(0);

    await expect(
      page
        .getByRole('button', {
          name:
            /Awaiting acknowledgement/,
        })
        .locator('strong'),
    ).toHaveText('0');

    const acknowledgedReportedCard =
      page.locator(
        '.soc-incident-card',
      ).filter({
        hasText: incidentIdA,
      });

    await expect(
      acknowledgedReportedCard.locator(
        '.incident-status',
      ),
    ).toHaveText(
      'Acknowledged',
    );
  },
);
