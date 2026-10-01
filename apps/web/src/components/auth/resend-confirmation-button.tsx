'use client';

import Link from 'next/link';
import {
  useState,
  useSyncExternalStore,
} from 'react';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

const pendingSignupEmailKey =
  'tourist-safety:pending-signup-email';

const lastResendAtKey =
  'tourist-safety:last-signup-resend-at';

const resendCooldownMs = 60_000;

function subscribeToPendingEmail() {
  return () => {};
}

function readPendingEmail() {
  return (
    window.sessionStorage.getItem(
      pendingSignupEmailKey,
    ) ?? ''
  );
}

function readPendingEmailOnServer() {
  return '';
}

export function ResendConfirmationButton() {
  const email = useSyncExternalStore(
    subscribeToPendingEmail,
    readPendingEmail,
    readPendingEmailOnServer,
  );

  const [pending, setPending] = useState(false);
  const [message, setMessage] =
    useState<string | null>(null);
  const [messageKind, setMessageKind] =
    useState<'success' | 'error'>('success');

  async function resendConfirmation() {
    setMessage(null);

    if (!email) {
      setMessageKind('error');
      setMessage(
        'The signup email is not available in this browser tab. Return to Create account to start a new registration.',
      );
      return;
    }

    const lastResendAt = Number(
      window.sessionStorage.getItem(
        lastResendAtKey,
      ) ?? '0',
    );

    const elapsed =
      Date.now() - lastResendAt;

    if (
      Number.isFinite(lastResendAt) &&
      lastResendAt > 0 &&
      elapsed < resendCooldownMs
    ) {
      const secondsRemaining = Math.ceil(
        (resendCooldownMs - elapsed) / 1000,
      );

      setMessageKind('error');
      setMessage(
        `Please wait ${secondsRemaining} seconds before requesting another confirmation email.`,
      );
      return;
    }

    const client =
      getBrowserSupabaseClient();

    if (!client) {
      setMessageKind('error');
      setMessage(
        'Authentication is not configured for this environment.',
      );
      return;
    }

    setPending(true);

    try {
      const { error } =
        await client.auth.resend({
          type: 'signup',
          email,
          options: {
            emailRedirectTo:
              window.location.origin +
              '/auth/confirm?flow=signup',
          },
        });

      if (error) {
        setMessageKind('error');
        setMessage(
          'Unable to resend the confirmation email right now. Please wait a moment and try again.',
        );
        return;
      }

      window.sessionStorage.setItem(
        lastResendAtKey,
        String(Date.now()),
      );

      setMessageKind('success');
      setMessage(
        'A new confirmation email was requested. Check your inbox and spam folder.',
      );
    } finally {
      setPending(false);
    }
  }

  function clearPendingSignup() {
    window.sessionStorage.removeItem(
      pendingSignupEmailKey,
    );
    window.sessionStorage.removeItem(
      lastResendAtKey,
    );
  }

  return (
    <div className="auth-resend">
      {email ? (
        <p className="auth-confirmation-email">
          If confirmation is required, a link will be sent to{' '}
          <strong>{email}</strong>.
        </p>
      ) : null}

      <button
        className="auth-resend__button"
        type="button"
        disabled={pending}
        onClick={resendConfirmation}
      >
        {pending
          ? 'Sending…'
          : 'Resend confirmation email'}
      </button>

      {message ? (
        <p
          className={
            messageKind === 'success'
              ? 'auth-resend__message auth-resend__message--success'
              : 'auth-resend__message auth-resend__message--error'
          }
          role={
            messageKind === 'error'
              ? 'alert'
              : 'status'
          }
        >
          {message}
        </p>
      ) : null}

      <p className="auth-change-email">
        Wrong email?{' '}
        <Link
          href="/auth/register"
          onClick={clearPendingSignup}
        >
          Change email
        </Link>
      </p>
    </div>
  );
}
