'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  destinationForAccount,
  resolveSignedInAccount,
} from '@/lib/api/accounts';
import { PasswordVisibilityButton } from '@/components/auth/password-visibility-button';
import {
  isPlausibleEmailAddress,
  suggestCommonEmailAddress,
} from '@/lib/auth/email-validation';
import { TOURIST_SAFETY_WARNING_ACK_KEY } from '@/lib/auth/tourist-safety-warning';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export function LoginForm() {
  const router = useRouter();

  const [pending, setPending] = useState(false);
  const [message, setMessage] =
    useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] =
    useState(false);

  const emailSuggestion =
    emailTouched
      ? suggestCommonEmailAddress(email)
      : null;
  const [showPassword, setShowPassword] =
    useState(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const email = String(
      form.get('email') ?? '',
    ).trim();
    const password = String(
      form.get('password') ?? '',
    );

    if (!isPlausibleEmailAddress(email)) {
      setEmailTouched(true);
      setMessage(
        'Enter a valid email address before signing in.',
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
        await client.auth.signInWithPassword({
          email,
          password,
        });

      if (error) {
        if (
          error.code === 'email_not_confirmed'
        ) {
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

      const accessToken =
        data.session?.access_token;

      if (!accessToken) {
        setMessage(
          'A valid authenticated session was not established.',
        );
        return;
      }

      try {
        const account =
          await resolveSignedInAccount(
            accessToken,
          );

        const destination =
          destinationForAccount(account);

        if (!destination) {
          await client.auth.signOut();
          setMessage(
            'This account role does not yet have a web application shell.',
          );
          return;
        }

        if (destination === '/tourist') {
          try {
            window.sessionStorage.removeItem(
              TOURIST_SAFETY_WARNING_ACK_KEY,
            );
          } catch {
            // Browser session storage is optional.
          }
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
        <label htmlFor="login-email">
          Email address
        </label>
        <input
          id="login-email"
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
              ? 'login-email-error'
              : undefined
          }
          onChange={(event) =>
            setEmail(event.currentTarget.value)
          }
          onBlur={() => setEmailTouched(true)}
        />

        {emailTouched &&
        email.length > 0 &&
        !isPlausibleEmailAddress(email) ? (
          <p
            id="login-email-error"
            className="field-validation field-validation--error"
          >
            Enter a valid email address, for example
            name@example.com.
          </p>
        ) : null}

        {emailSuggestion ? (
          <div
            id="login-email-suggestion"
            className="email-suggestion"
            role="status"
          >
            <span>
              Did you mean{' '}
              <strong>{emailSuggestion}</strong>?
            </span>

            <button
              type="button"
              onClick={() => {
                setEmail(emailSuggestion);
                setEmailTouched(true);
                setMessage(null);
              }}
            >
              Use this address
            </button>
          </div>
        ) : null}
      </div>

      <div className="form-field">
        <div className="form-label-row">
          <label htmlFor="login-password">
            Password
          </label>

          <Link href="/auth/forgot-password">
            Forgot password?
          </Link>
        </div>

        <div className="password-input">
          <input
            id="login-password"
            name="password"
            type={
              showPassword
                ? 'text'
                : 'password'
            }
            autoComplete="current-password"
            required
          />

          <PasswordVisibilityButton
            visible={showPassword}
            inputId="login-password"
            onToggle={() =>
              setShowPassword(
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
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
