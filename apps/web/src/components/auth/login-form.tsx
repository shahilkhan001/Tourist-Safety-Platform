'use client';

import Link from 'next/link';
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

export function LoginForm() {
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
        await client.auth.signInWithPassword({
          email,
          password,
        });

      if (error) {
        if (error.code === 'email_not_confirmed') {
          setMessage(
            'Confirm your email address before signing in.',
          );
        } else {
          setMessage(
            'Unable to sign in. Check your email and password and try again.',
          );
        }

        return;
      }

      const accessToken = data.session?.access_token;

      if (!accessToken) {
        setMessage(
          'A valid authenticated session was not established.',
        );
        return;
      }

      try {
        const account =
          await resolveSignedInAccount(accessToken);

        const destination =
          destinationForAccount(account);

        if (!destination) {
          await client.auth.signOut();
          setMessage(
            'This account role does not yet have a web application shell.',
          );
          return;
        }

        router.replace(destination);
        router.refresh();
      } catch {
        await client.auth.signOut();

        setMessage(
          'Your provider sign-in succeeded, but the application account could not be opened. Please try again or contact the platform administrator.',
        );
      }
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
        <label htmlFor="login-email">Email address</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
        />
      </div>

      <div className="form-field">
        <div className="form-label-row">
          <label htmlFor="login-password">Password</label>

          <Link href="/auth/forgot-password">
            Forgot password?
          </Link>
        </div>

        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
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
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
