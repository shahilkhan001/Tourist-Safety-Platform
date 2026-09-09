import {
  expect,
  test,
  type Page,
} from '@playwright/test';

const harnessPath =
  '/playwright-location';

const coverageRegion = {
  id: '90000000-0000-4000-8000-000000000001',
  name: 'Gangtok–Tsomgo Stage 6 Test Coverage',
  state: 'Sikkim',
  district: 'Gangtok',
  coverageType: 'HAZARD_DATASET',
};

const riskZoneId =
  '90000000-0000-4000-8000-000000000002';

interface MockLocationResponseOptions {
  overallState:
    | 'OUTSIDE'
    | 'APPROACHING'
    | 'INSIDE'
    | null;
  coverageAvailable: boolean;
  warning?: 'APPROACH' | 'ENTRY';
}

function mockResponse({
  overallState,
  coverageAvailable,
  warning,
}: MockLocationResponseOptions) {
  const hasZone =
    overallState === 'APPROACHING' ||
    overallState === 'INSIDE';

  return {
    currentLocation: {
      latitude: 27.325,
      longitude: 88.625,
      accuracyM: 8,
      capturedAt:
        '2026-09-06T10:30:00.000Z',
      receivedAt:
        '2026-09-06T10:30:01.000Z',
      source:
        'BROWSER_GEOLOCATION',
    },
    coverage: {
      available: coverageAvailable,
      regions: coverageAvailable
        ? [coverageRegion]
        : [],
    },
    overallState,
    zones: hasZone
      ? [
          {
            id: riskZoneId,
            name: 'Stage 6 Landslide Test Zone',
            category: 'LANDSLIDE',
            severity: 'HIGH',
            state: overallState,
            previousState:
              overallState === 'INSIDE'
                ? 'APPROACHING'
                : 'OUTSIDE',
            distanceToBoundaryM:
              overallState === 'INSIDE'
                ? 180
                : 640,
            warningDistanceM: 1000,
            advisoryText:
              'Use caution near this synthetic test zone.',
            isSynthetic: true,
          },
        ]
      : [],
    transitions: hasZone
      ? [
          {
            type:
              overallState === 'INSIDE'
                ? 'ENTERED'
                : 'APPROACH_STARTED',
            riskZoneId,
            riskZoneName:
              'Stage 6 Landslide Test Zone',
            fromState:
              overallState === 'INSIDE'
                ? 'APPROACHING'
                : 'OUTSIDE',
            toState: overallState,
            occurredAt:
              '2026-09-06T10:30:01.000Z',
          },
        ]
      : [],
    warnings: warning
      ? [
          {
            type: warning,
            riskZoneId,
            riskZoneName:
              'Stage 6 Landslide Test Zone',
            message:
              warning === 'ENTRY'
                ? 'You have entered the mapped risk zone: Stage 6 Landslide Test Zone.'
                : 'Risk zone ahead: Stage 6 Landslide Test Zone. You are approximately 640 m from the mapped boundary.',
          },
        ]
      : [],
  };
}

async function installSuccessfulGeolocation(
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
            getCurrentPosition() {},
            watchPosition(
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
                    altitudeAccuracy: null,
                    heading: null,
                    speed: null,
                    toJSON() {
                      return {};
                    },
                  },
                  timestamp: Date.now(),
                  toJSON() {
                    return {};
                  },
                });
              });

              return 91;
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

async function mockLocationApi(
  page: Page,
  responseBody: ReturnType<
    typeof mockResponse
  >,
) {
  await page.route(
    '**/api/v1/location',
    async (route) => {
      const request = route.request();

      if (request.method() === 'OPTIONS') {
        await route.fulfill({
          status: 204,
          headers: {
            'Access-Control-Allow-Origin':
              'http://localhost:3000',
            'Access-Control-Allow-Headers':
              'authorization,content-type',
            'Access-Control-Allow-Methods':
              'POST,OPTIONS',
          },
        });
        return;
      }

      expect(
        request.headers().authorization,
      ).toBe(
        'Bearer stage6-playwright-token',
      );

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {
          'Access-Control-Allow-Origin':
            'http://localhost:3000',
        },
        body: JSON.stringify(responseBody),
      });
    },
  );
}

test('location monitoring is opt-in and stopping clears the browser watch',
  async ({ page }) => {
    await page.addInitScript(() => {
      const state = {
        watchCalls: 0,
        clearCalls: 0,
      };

      const testWindow =
        window as typeof window & {
          __stage6GeoState?: typeof state;
        };

      testWindow.__stage6GeoState =
        state;

      Object.defineProperty(
        navigator,
        'geolocation',
        {
          configurable: true,
          value: {
            getCurrentPosition() {},
            watchPosition() {
              state.watchCalls += 1;
              return 73;
            },
            clearWatch(id: number) {
              if (id === 73) {
                state.clearCalls += 1;
              }
            },
          },
        },
      );
    });

    await page.goto(harnessPath);

    await expect(
      page.getByText('Monitoring off'),
    ).toBeVisible();

    const initialWatchCalls =
      await page.evaluate(() => {
        const testWindow =
          window as typeof window & {
            __stage6GeoState?: {
              watchCalls: number;
            };
          };

        return (
          testWindow
            .__stage6GeoState
            ?.watchCalls ?? -1
        );
      });

    expect(initialWatchCalls).toBe(0);

    await page
      .getByRole('button', {
        name: 'Start location monitoring',
      })
      .click();

    await expect(
      page.getByText(
        'Location monitoring active',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    const watchCalls =
      await page.evaluate(() => {
        const testWindow =
          window as typeof window & {
            __stage6GeoState?: {
              watchCalls: number;
            };
          };

        return (
          testWindow
            .__stage6GeoState
            ?.watchCalls ?? -1
        );
      });

    expect(watchCalls).toBe(1);

    await page
      .getByRole('button', {
        name: 'Stop location monitoring',
      })
      .click();

    await expect(
      page.getByText('Monitoring off'),
    ).toBeVisible();

    const clearCalls =
      await page.evaluate(() => {
        const testWindow =
          window as typeof window & {
            __stage6GeoState?: {
              clearCalls: number;
            };
          };

        return (
          testWindow
            .__stage6GeoState
            ?.clearCalls ?? -1
        );
      });

    expect(clearCalls).toBe(1);
  });

test('permission denial keeps the application usable and explains recovery',
  async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(
        navigator,
        'geolocation',
        {
          configurable: true,
          value: {
            getCurrentPosition() {},
            watchPosition(
              _success:
                PositionCallback,
              error:
                PositionErrorCallback,
            ) {
              queueMicrotask(() => {
                error({
                  code: 1,
                  message:
                    'Permission denied by test browser.',
                  PERMISSION_DENIED: 1,
                  POSITION_UNAVAILABLE: 2,
                  TIMEOUT: 3,
                });
              });

              return 81;
            },
            clearWatch() {},
          },
        },
      );
    });

    await page.goto(harnessPath);

    await page
      .getByRole('button', {
        name: 'Start location monitoring',
      })
      .click();

    const permissionAlert =
      page.locator(
        '.form-message[role="alert"]',
      );

    await expect(
      permissionAlert,
    ).toContainText(
      'Location permission was denied.',
    );

    await expect(
      permissionAlert,
    ).toContainText(
      'Allow location access for this site',
    );

    await expect(
      page.getByText(
        'Not checked yet',
        {
          exact: true,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole('button', {
        name: 'Start location monitoring',
      }),
    ).toBeEnabled();
  });

test('unsupported-area response never presents missing coverage as safety',
  async ({ page }) => {
    await installSuccessfulGeolocation(
      page,
      {
        latitude: 27.14,
        longitude: 83.56,
        accuracy: 12,
      },
    );

    await mockLocationApi(
      page,
      mockResponse({
        overallState: null,
        coverageAvailable: false,
      }),
    );

    await page.goto(harnessPath);

    await page
      .getByRole('button', {
        name: 'Start location monitoring',
      })
      .click();

    await expect(
      page
        .locator(
          '.location-safety__snapshot strong',
        )
        .filter({
          hasText:
            'Mapped coverage unavailable',
        }),
    ).toBeVisible();

    await page
      .getByText(
        'View location safety details',
        {
          exact: true,
        },
      )
      .click();

    await expect(
      page.getByText(
        'This does not mean the area is safe.',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name:
          'No mapped risk-zone information for this area',
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Absence of coverage must not be interpreted as evidence that the area is safe.',
      ),
    ).toBeVisible();
  });

test('approaching state renders mapped-zone warning and boundary distance',
  async ({ page }) => {
    await installSuccessfulGeolocation(
      page,
      {
        latitude: 27.325,
        longitude: 88.615,
        accuracy: 8,
      },
    );

    await mockLocationApi(
      page,
      mockResponse({
        overallState:
          'APPROACHING',
        coverageAvailable: true,
        warning: 'APPROACH',
      }),
    );

    await page.goto(harnessPath);

    await page
      .getByRole('button', {
        name: 'Start location monitoring',
      })
      .click();

    await expect(
      page
        .locator(
          '.location-safety__snapshot strong',
        )
        .filter({
          hasText:
            'Approaching a mapped risk zone',
        }),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name: 'Mapped risk zone ahead',
      }),
    ).toBeVisible();

    await page
      .getByText(
        'View location safety details',
        {
          exact: true,
        },
      )
      .click();

    await expect(
      page.getByText(
        'Stage 6 Landslide Test Zone',
        {
          exact: true,
        },
      ).first(),
    ).toBeVisible();

    await expect(
      page.getByText('640 m', {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Synthetic demonstration data',
      ),
    ).toBeVisible();
  });

test('inside state renders entry warning and active zone guidance',
  async ({ page }) => {
    await installSuccessfulGeolocation(
      page,
      {
        latitude: 27.325,
        longitude: 88.625,
        accuracy: 7,
      },
    );

    await mockLocationApi(
      page,
      mockResponse({
        overallState: 'INSIDE',
        coverageAvailable: true,
        warning: 'ENTRY',
      }),
    );

    await page.goto(harnessPath);

    await page
      .getByRole('button', {
        name: 'Start location monitoring',
      })
      .click();

    await expect(
      page
        .locator(
          '.location-safety__snapshot strong',
        )
        .filter({
          hasText:
            'Inside a mapped risk zone',
        }),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', {
        name: 'Mapped risk-zone entry',
      }),
    ).toBeVisible();

    await page
      .getByText(
        'View location safety details',
        {
          exact: true,
        },
      )
      .click();

    await expect(
      page.getByText(
        'You have entered the mapped risk zone',
        {
          exact: false,
        },
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        'Use caution near this synthetic test zone.',
      ),
    ).toBeVisible();
  });
