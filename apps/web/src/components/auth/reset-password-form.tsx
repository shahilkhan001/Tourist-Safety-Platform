'use client';

import { useRouter } from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import { PasswordVisibilityButton } from '@/components/auth/password-visibility-button';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

const passwordRules = [
  {
    id: 'length',
    label: 'At least 12 characters',
    test: (password: string) =>
      password.length >= 12,
  },
  {
    id: 'uppercase',
    label: 'At least one uppercase letter',
    test: (password: string) =>
      /[A-Z]/.test(password),
  },
  {
    id: 'lowercase',
    label: 'At least one lowercase letter',
    test: (password: string) =>
      /[a-z]/.test(password),
  },
  {
    id: 'number',
    label: 'At least one number',
    test: (password: string) =>
      /\d/.test(password),
  },
  {
    id: 'symbol',
    label: 'At least one symbol',
    test: (password: string) =>
      /[^A-Za-z0-9]/.test(password),
  },
] as const;

function passwordMeetsRequirements(
  password: string,
): boolean {
  return passwordRules.every((rule) =>
    rule.test(password),
  );
}

export function ResetPasswordForm() {
  const router = useRouter();

  const [pending, setPending] =
    useState(false);
  const [message, setMessage] =
    useState<string | null>(null);
  const [password, setPassword] =
    useState('');
  const [confirmation, setConfirmation] =
    useState('');
  const [showPassword, setShowPassword] =
    useState(false);
  const [
    showPasswordConfirmation,
    setShowPasswordConfirmation,
  ] = useState(false);

  const requirementStates =
    passwordRules.map((rule) => ({
      ...rule,
      met: rule.test(password),
    }));

  const passwordValid =
    passwordMeetsRequirements(password);

  const showRequirements =
    password.length > 0 &&
    !passwordValid;

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    if (
      !passwordMeetsRequirements(
        password,
      )
    ) {
      setMessage(
        'Choose a password that meets all password requirements.',
      );
      return;
    }

    if (password !== confirmation) {
      setMessage(
        'The two password entries do not match.',
      );
      return;
    }

    const client =
      getBrowserSupabaseClient();

    if (!client) {
      setMessage(
        'Authentication is not configured for this environment.',
      );
      return;
    }

    setPending(true);

    try {
      const { error } =
        await client.auth.updateUser({
          password,
        });

      if (error) {
        setMessage(
          'The reset session is invalid or expired, or the new password does not meet the configured policy.',
        );
        return;
      }

      await client.auth.signOut();

      router.replace('/auth/login');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="auth-form"
      onSubmit={handleSubmit}
    >
      <div className="form-field">
        <label htmlFor="new-password">
          New password
        </label>

        <div className="password-input">
          <input
            id="new-password"
            name="password"
            type={
              showPassword
                ? 'text'
                : 'password'
            }
            autoComplete="new-password"
            minLength={12}
            required
            value={password}
            aria-describedby={
              showRequirements
                ? 'reset-password-requirements'
                : undefined
            }
            onChange={(event) =>
              setPassword(
                event.currentTarget.value,
              )
            }
          />

          <PasswordVisibilityButton
            visible={showPassword}
            inputId="new-password"
            onToggle={() =>
              setShowPassword(
                (current) => !current,
              )
            }
          />
        </div>

        {showRequirements ? (
          <ul
            id="reset-password-requirements"
            className="password-requirements"
            aria-label="Password requirements"
          >
            {requirementStates.map(
              (rule) => (
                <li
                  key={rule.id}
                  className={
                    rule.met
                      ? 'password-requirement password-requirement--met'
                      : 'password-requirement password-requirement--unmet'
                  }
                >
                  <span
                    className="password-requirement__icon"
                    aria-hidden="true"
                  >
                    {rule.met
                      ? '✓'
                      : '×'}
                  </span>

                  <span>
                    {rule.label}
                  </span>
                </li>
              ),
            )}
          </ul>
        ) : null}
      </div>

      <div className="form-field">
        <label htmlFor="new-password-confirmation">
          Confirm new password
        </label>

        <div className="password-input">
          <input
            id="new-password-confirmation"
            name="passwordConfirmation"
            type={
              showPasswordConfirmation
                ? 'text'
                : 'password'
            }
            autoComplete="new-password"
            minLength={12}
            required
            value={confirmation}
            onChange={(event) =>
              setConfirmation(
                event.currentTarget.value,
              )
            }
          />

          <PasswordVisibilityButton
            visible={
              showPasswordConfirmation
            }
            inputId="new-password-confirmation"
            onToggle={() =>
              setShowPasswordConfirmation(
                (current) => !current,
              )
            }
          />
        </div>
      </div>

      {message ? (
        <div
          className="form-message form-message--error"
          role="alert"
        >
          {message}
        </div>
      ) : null}

      <button
        className="button button--primary auth-submit"
        type="submit"
        disabled={pending}
      >
        {pending
          ? 'Updating password…'
          : 'Set new password'}
      </button>
    </form>
  );
}
