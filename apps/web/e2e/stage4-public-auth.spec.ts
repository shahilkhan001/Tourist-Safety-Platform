import { expect, test } from '@playwright/test';

const publicRoutes = [
  '/',
  '/safety',
  '/emergency',
] as const;

const authRoutes = [
  {
    path: '/auth/login',
    heading: 'Sign in to your account',
  },
  {
    path: '/auth/register',
    heading: 'Create your tourist account',
  },
  {
    path: '/auth/forgot-password',
    heading: 'Reset your password',
  },
  {
    path: '/auth/reset-password',
    heading: 'Choose a new password',
  },
  {
    path: '/auth/check-email',
    heading: 'Check your email',
  },
  {
    path: '/auth/error',
    heading:
      'We could not complete that authentication request',
  },
] as const;

for (const path of publicRoutes) {
  test(`${path} renders its public page`, async ({
    page,
  }) => {
    const response = await page.goto(path);

    expect(response?.ok()).toBeTruthy();

    await expect(
      page.getByRole('heading', {
        level: 1,
      }),
    ).toBeVisible();

    await expect(
      page.locator('h1'),
    ).toHaveCount(1);
  });
}

for (const route of authRoutes) {
  test(`${route.path} renders the expected authentication view`,
    async ({ page }) => {
      const response = await page.goto(route.path);

      expect(response?.ok()).toBeTruthy();

      await expect(
        page.getByRole('heading', {
          level: 1,
          name: route.heading,
        }),
      ).toBeVisible();
    });
}

test('unknown route renders the custom not-found view',
  async ({ page }) => {
    const response = await page.goto(
      '/this-route-does-not-exist',
    );

    expect(response?.status()).toBe(404);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'We could not find that page',
      }),
    ).toBeVisible();
  });

test('signed-out tourist route redirects to login',
  async ({ page }) => {
    await page.goto('/tourist');

    await expect(page).toHaveURL(
      /\/auth\/login$/,
    );

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Sign in to your account',
      }),
    ).toBeVisible();
  });

test('signed-out SOC route redirects to login',
  async ({ page }) => {
    await page.goto('/soc');

    await expect(page).toHaveURL(
      /\/auth\/login$/,
    );

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Sign in to your account',
      }),
    ).toBeVisible();
  });
