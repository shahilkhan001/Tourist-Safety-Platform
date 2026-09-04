'use client';

import {
  useState,
  type FormEvent,
} from 'react';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();

    const client = getBrowserSupabaseClient();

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
          email,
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
          If the address is eligible for password recovery, a
          reset message has been requested.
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
        />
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
        {pending ? 'Requesting…' : 'Send reset instructions'}
      </button>
    </form>
  );
}
