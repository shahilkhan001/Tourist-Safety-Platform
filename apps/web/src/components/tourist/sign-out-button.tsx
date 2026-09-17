'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TOURIST_SAFETY_WARNING_ACK_KEY } from '@/lib/auth/tourist-safety-warning';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setMessage(null);

    const client = getBrowserSupabaseClient();

    if (!client) {
      setMessage(
        'Authentication is not configured for this environment.',
      );
      setPending(false);
      return;
    }

    try {
      const { error } = await client.auth.signOut();

      if (error) {
        setMessage(
          'Unable to sign out right now. Please try again.',
        );
        return;
      }

      try {
        window.sessionStorage.removeItem(
          TOURIST_SAFETY_WARNING_ACK_KEY,
        );
      } catch {
        // Browser session storage is optional.
      }

      router.replace('/auth/login');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="app-sign-out">
      <button
        className="app-sign-out__button"
        type="button"
        onClick={handleSignOut}
        disabled={pending}
      >
        {pending ? 'Signing out…' : 'Sign out'}
      </button>

      {message ? (
        <p
          className="app-sign-out__error"
          role="alert"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
