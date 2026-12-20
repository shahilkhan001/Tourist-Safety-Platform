import { expect, test } from '@playwright/test';

test('registration validates email and suggests a common provider correction',
  async ({ page }) => {
    await page.goto('/auth/register');

    const email = page.getByLabel('Email address');

    await email.fill('person@gmail,com');
    await email.blur();

    await expect(
      page.getByText(
        'Enter a valid email address, for example name@example.com.',
      ),
    ).toBeVisible();

    await email.fill('person@gmal.com');
    await email.blur();

    await expect(
      page.getByText(/Did you mean/),
    ).toContainText('person@gmail.com');

    await page
      .getByRole('button', {
        name: 'Use this address',
      })
      .click();

    await expect(email).toHaveValue(
      'person@gmail.com',
    );
  });

test('registration shows live password requirements and visibility controls',
  async ({ page }) => {
    await page.goto('/auth/register');

    const password =
      page.getByLabel('Password', {
        exact: true,
      });
    const confirmation =
      page.getByLabel('Confirm password');

    await password.fill('weak');

    const requirements = page.getByRole(
      'list',
      {
        name: 'Password requirements',
      },
    );

    await expect(requirements).toBeVisible();
    await expect(requirements.locator('li')).toHaveCount(5);

    const passwordToggle = page.locator(
      'button[aria-controls="register-password"]',
    );

    await expect(password).toHaveAttribute(
      'type',
      'password',
    );

    await passwordToggle.click();

    await expect(password).toHaveAttribute(
      'type',
      'text',
    );

    await passwordToggle.click();

    await expect(password).toHaveAttribute(
      'type',
      'password',
    );

    const confirmationToggle = page.locator(
      'button[aria-controls="register-password-confirmation"]',
    );

    await confirmation.fill('Confirmation1!');

    await confirmationToggle.click();

    await expect(confirmation).toHaveAttribute(
      'type',
      'text',
    );

    await password.fill('ValidPassword1!');

    await expect(requirements).toHaveCount(0);
  });

test('sign in validates malformed email and can reveal the password',
  async ({ page }) => {
    await page.goto('/auth/login');

    const email = page.getByLabel('Email address');
    const password = page.locator('#login-password');

    await email.fill('person@gmail,com');
    await email.blur();

    await expect(
      page.getByText(
        'Enter a valid email address, for example name@example.com.',
      ),
    ).toBeVisible();

    await email.fill('person@gmal.com');
    await email.blur();

    await expect(
      page.getByText(/Did you mean/),
    ).toContainText('person@gmail.com');

    await password.fill('ExamplePassword1!');

    const toggle = page.locator(
      'button[aria-controls="login-password"]',
    );

    await toggle.click();

    await expect(password).toHaveAttribute(
      'type',
      'text',
    );

    await toggle.click();

    await expect(password).toHaveAttribute(
      'type',
      'password',
    );
  });

test('forgot-password page validates malformed email locally',
  async ({ page }) => {
    await page.goto('/auth/forgot-password');

    const email = page.getByLabel('Email address');

    await email.fill('person@gmail,com');
    await email.blur();

    await expect(
      page.getByText(
        'Enter a valid email address, for example name@example.com.',
      ),
    ).toBeVisible();
  });

test('check-email page shows the pending signup destination and change-email action',
  async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem(
        'tourist-safety:pending-signup-email',
        'person@example.com',
      );
      window.sessionStorage.setItem(
        'tourist-safety:last-signup-resend-at',
        '123456',
      );
    });

    await page.goto('/auth/check-email');

    await expect(
      page.locator('.auth-confirmation-email'),
    ).toContainText(
      'If confirmation is required, a link will be sent to person@example.com.',
    );

    await expect(
      page.getByRole('button', {
        name: 'Resend confirmation email',
      }),
    ).toBeVisible();

    await page
      .getByRole('link', {
        name: 'Change email',
      })
      .click();

    await expect(page).toHaveURL(
      /\/auth\/register$/,
    );

    const pendingEmail =
      await page.evaluate(() =>
        window.sessionStorage.getItem(
          'tourist-safety:pending-signup-email',
        ),
      );

    const resendTimestamp =
      await page.evaluate(() =>
        window.sessionStorage.getItem(
          'tourist-safety:last-signup-resend-at',
        ),
      );

    expect(pendingEmail).toBeNull();
    expect(resendTimestamp).toBeNull();
  });

test('reset-password page uses the same live password policy and visibility controls',
  async ({ page }) => {
    await page.goto('/auth/reset-password');

    const password =
      page.getByLabel('New password', {
        exact: true,
      });
    const confirmation =
      page.getByLabel(
        'Confirm new password',
      );

    await password.fill('weak');

    const requirements = page.getByRole(
      'list',
      {
        name: 'Password requirements',
      },
    );

    await expect(requirements).toBeVisible();
    await expect(requirements.locator('li')).toHaveCount(5);

    const passwordToggle = page.locator(
      'button[aria-controls="new-password"]',
    );

    await passwordToggle.click();

    await expect(password).toHaveAttribute(
      'type',
      'text',
    );

    const confirmationToggle = page.locator(
      'button[aria-controls="new-password-confirmation"]',
    );

    await confirmation.fill('ValidPassword1!');
    await confirmationToggle.click();

    await expect(confirmation).toHaveAttribute(
      'type',
      'text',
    );

    await password.fill('ValidPassword1!');

    await expect(requirements).toHaveCount(0);
  });
