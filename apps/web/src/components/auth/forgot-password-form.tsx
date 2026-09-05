'use client';

import {
  useState,
  type FormEvent,
} from 'react';
import { isPlausibleEmailAddress } from '@/lib/auth/email-validation';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] =
    useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] =
    useState(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const submittedEmail = email.trim();

    if (
      !isPlausibleEmailAddress(
        submittedEmail,
      )
    ) {
      setEmailTouched(true);
      setMessage(
        'Enter a valid email address before requesting a password reset.',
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
        await client.auth.resetPasswordForEmail(
          submittedEmail,
          {
            redirectTo:
              window.location.origin +
              '/auth/confirm?flow=recovery',
          },
        );

      if (error) {
        setMessage(
          'Unable to request a password reset right now. Please wait before trying again.',
        );
        return;
      }

      setSent(true);
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div
        className="auth-state"
        aria-live="polite"
      >
        <h2>Check your email</h2>

        <p>
          If an account exists for this email, a password-reset
          link will arrive shortly at{' '}
          <strong>{email.trim()}</strong>. Check your inbox and
          spam folder.
        </p>
      </div>
    );
  }

  return (
    <form
      className="auth-form"
      onSubmit={handleSubmit}
    >
      <div className="form-field">
        <label htmlFor="recovery-email">
          Email address
        </label>

        <input
          id="recovery-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
          value={email}
          aria-invalid={
            emailTouched &&
            !isPlausibleEmailAddress(email)
          }
          aria-describedby={
            emailTouched &&
            !isPlausibleEmailAddress(email)
              ? 'recovery-email-error'
              : undefined
          }
          onChange={(event) =>
            setEmail(
              event.currentTarget.value,
            )
          }
          onBlur={() =>
            setEmailTouched(true)
          }
        />

        {emailTouched &&
        email.length > 0 &&
        !isPlausibleEmailAddress(email) ? (
          <p
            id="recovery-email-error"
            className="field-validation field-validation--error"
          >
            Enter a valid email address, for example
            name@example.com.
          </p>
        ) : null}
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
          ? 'Requesting…'
          : 'Send reset instructions'}
      </button>
    </form>
  );
}
