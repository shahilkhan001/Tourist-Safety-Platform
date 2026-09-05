'use client';

import { useRouter } from 'next/navigation';
import {
  useState,
  type FormEvent,
} from 'react';
import { apiRequest } from '@/lib/api/client';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

interface ProfileFormProps {
  initialFullName: string | null;
  email: string | null;
}

interface TouristProfileView {
  fullName: string | null;
}

export function ProfileForm({
  initialFullName,
  email,
}: ProfileFormProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState(
    initialFullName ?? '',
  );
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(
    null,
  );
  const [messageKind, setMessageKind] = useState<
    'success' | 'error'
  >('success');

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    const normalizedFullName = fullName.trim();

    if (normalizedFullName.length > 160) {
      setMessageKind('error');
      setMessage(
        'Full name must be 160 characters or fewer.',
      );
      return;
    }

    const client = getBrowserSupabaseClient();

    if (!client) {
      setMessageKind('error');
      setMessage(
        'Authentication is not configured for this environment.',
      );
      return;
    }

    setPending(true);

    try {
      const {
        data: sessionData,
        error: sessionError,
      } = await client.auth.getSession();

      const accessToken =
        sessionData.session?.access_token ?? null;

      if (sessionError || !accessToken) {
        setMessageKind('error');
        setMessage(
          'Your authenticated session is no longer available. Sign in again.',
        );
        return;
      }

      const updated =
        await apiRequest<TouristProfileView>(
          '/api/v1/me/profile',
          {
            method: 'PATCH',
            accessToken,
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              fullName:
                normalizedFullName.length > 0
                  ? normalizedFullName
                  : null,
            }),
          },
        );

      setFullName(updated.fullName ?? '');
      setMessageKind('success');
      setMessage('Profile updated successfully.');

      /*
       * Refresh server-rendered account data so the Tourist
       * shell immediately reflects the updated display name.
       */
      router.refresh();
    } catch {
      setMessageKind('error');
      setMessage(
        'Unable to update your profile right now. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="app-form-card"
      onSubmit={handleSubmit}
    >
      <div className="app-form-card__heading">
        <h2>Personal information</h2>
        <p>
          Keep the basic profile information associated with
          your tourist account up to date.
        </p>
      </div>

      <div className="app-form-grid">
        <div className="form-field">
          <label htmlFor="profile-full-name">
            Full name
          </label>

          <input
            id="profile-full-name"
            name="fullName"
            type="text"
            value={fullName}
            onChange={(event) =>
              setFullName(event.target.value)
            }
            autoComplete="name"
            maxLength={160}
            disabled={pending}
          />

          <p className="app-field-help">
            Optional. Maximum 160 characters.
          </p>
        </div>

        <div className="form-field">
          <label htmlFor="profile-email">
            Email address
          </label>

          <input
            id="profile-email"
            type="email"
            value={email ?? ''}
            readOnly
            aria-describedby="profile-email-help"
          />

          <p
            id="profile-email-help"
            className="app-field-help"
          >
            Email is managed by the authentication provider
            and cannot be changed from this profile form.
          </p>
        </div>
      </div>

      {message ? (
        <div
          className={
            messageKind === 'success'
              ? 'app-form-message app-form-message--success'
              : 'app-form-message app-form-message--error'
          }
          role={messageKind === 'error' ? 'alert' : 'status'}
        >
          {message}
        </div>
      ) : null}

      <div className="app-form-actions">
        <button
          className="button button--primary"
          type="submit"
          disabled={pending}
        >
          {pending ? 'Saving…' : 'Save profile'}
        </button>
      </div>
    </form>
  );
}
