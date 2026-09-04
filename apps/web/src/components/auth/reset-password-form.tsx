'use client';

import {
  useRouter,
} from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export function ResetPasswordForm() {
  const router = useRouter();

  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const confirmation = String(
      form.get('passwordConfirmation') ?? '',
    );

    if (password !== confirmation) {
      setMessage('The two password entries do not match.');
      return;
    }

    if (password.length < 12) {
      setMessage(
        'Use a password containing at least 12 characters.',
      );
      return;
    }

    const client = getBrowserSupabaseClient();

    if (!client) {
      setMessage(
        'Authentication is not configured for this environment.',
      );
      return;
    }

    setPending(true);

    try {
      const { error } = await client.auth.updateUser({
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
        <input
          id="new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
        />
      </div>

      <div className="form-field">
        <label htmlFor="new-password-confirmation">
          Confirm new password
        </label>
        <input
          id="new-password-confirmation"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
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
        {pending ? 'Updating password…' : 'Set new password'}
      </button>
    </form>
  );
}
