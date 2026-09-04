'use client';

import {
  useRouter,
} from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  destinationForAccount,
  resolveSignedInAccount,
} from '@/lib/api/accounts';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export function RegisterForm() {
  const router = useRouter();

  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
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
      const { data, error } =
        await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              window.location.origin +
              '/auth/confirm?flow=signup',
          },
        });

      if (error) {
        setMessage(
          'Unable to create the account. Check the supplied details and try again.',
        );
        return;
      }

      /*
       * Email confirmation is enabled for this project, so the
       * normal path has no session until the email is confirmed.
       * This fallback remains correct if that provider setting is
       * deliberately changed in another environment.
       */
      if (data.session?.access_token) {
        try {
          const account =
            await resolveSignedInAccount(
              data.session.access_token,
            );

          const destination =
            destinationForAccount(account);

          if (destination) {
            router.replace(destination);
            router.refresh();
            return;
          }
        } catch {
          await client.auth.signOut();

          setMessage(
            'The identity was created, but the application account could not be initialized.',
          );
          return;
        }
      }

      router.push('/auth/check-email');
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
        <label htmlFor="register-email">
          Email address
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
        />
      </div>

      <div className="form-field">
        <label htmlFor="register-password">
          Password
        </label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
        />

        <p className="field-help">
          At least 12 characters. The authentication provider
          also enforces uppercase, lowercase, number, and symbol
          requirements configured for this project.
        </p>
      </div>

      <div className="form-field">
        <label htmlFor="register-password-confirmation">
          Confirm password
        </label>
        <input
          id="register-password-confirmation"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
        />
      </div>

      <div className="form-message form-message--info">
        Public registration always creates a tourist account.
        Operations and responder roles cannot be self-selected.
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
        {pending ? 'Creating account…' : 'Create tourist account'}
      </button>
    </form>
  );
}
