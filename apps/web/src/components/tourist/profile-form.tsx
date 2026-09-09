'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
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

  const [
    savedFullName,
    setSavedFullName,
  ] = useState(
    initialFullName ?? '',
  );

  const [isEditing, setIsEditing] =
    useState(false);

  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(
    null,
  );
  const [messageKind, setMessageKind] = useState<
    'success' | 'error'
  >('success');

  useEffect(() => {
    if (!message) {
      return;
    }

    const timeoutId =
      window.setTimeout(
        () => {
          setMessage(null);
        },
        messageKind === 'success'
          ? 6_000
          : 8_000,
      );

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [message, messageKind]);

  const normalizedDisplayName =
    savedFullName.trim();

  const hasUnsavedChanges =
    fullName.trim() !==
    savedFullName.trim();

  const identityLabel =
    normalizedDisplayName ||
    'Name not set';

  const identitySource =
    normalizedDisplayName ||
    email?.split('@')[0] ||
    'Tourist';

  const identityParts =
    identitySource
      .split(/\s+/)
      .filter(Boolean);

  const identityInitials =
    (
      identityParts.length >= 2
        ? (
            identityParts[0][0] +
            identityParts[
              identityParts.length - 1
            ][0]
          )
        : identitySource.slice(0, 2)
    ).toUpperCase();

  function startEditing() {
    setMessage(null);

    setFullName(
      savedFullName,
    );

    setIsEditing(true);
  }

  function cancelEditing() {
    setMessage(null);

    setFullName(
      savedFullName,
    );

    setIsEditing(false);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!isEditing) {
      return;
    }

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

      const persistedFullName =
        updated.fullName ?? '';

      setSavedFullName(
        persistedFullName,
      );
      setFullName(
        persistedFullName,
      );
      setIsEditing(false);

      setMessageKind('success');
      setMessage(
        'Profile updated successfully.',
      );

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
    <div className="tourist-profile-layout">
      <aside
        className="tourist-profile-summary"
        aria-label="Account identity"
      >
        <div
          className="tourist-profile-summary__avatar"
          aria-hidden="true"
        >
          {identityInitials}
        </div>

        <div className="tourist-profile-summary__identity">
          <span className="app-page__eyebrow">
            Tourist account
          </span>

          <h2>{identityLabel}</h2>

          <p>
            {email ?? 'Email unavailable'}
          </p>
        </div>

        <div className="tourist-profile-summary__meta">
          <span>Account role</span>
          <strong>Tourist</strong>
        </div>

        <p className="tourist-profile-summary__note">
          Your email and sign-in identity are managed by the
          authentication provider.
        </p>
      </aside>

      <form
        className="app-form-card tourist-profile-form"
        onSubmit={handleSubmit}
      >
      <div className="app-form-card__heading">
        <h2>Personal details</h2>
        <p>
          Update the personal name shown across your Tourist
          workspace. Your sign-in email remains read-only.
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
            onChange={(event) => {
              setMessage(null);
              setFullName(
                event.target.value,
              );
            }}
            readOnly={!isEditing}
            aria-readonly={!isEditing}
            autoComplete="off"
            maxLength={160}
            disabled={pending}
          />

          <p className="app-field-help">
            Optional. Used as your display name across the platform.
            Maximum 160 characters.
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

      <div className="app-form-actions">
        {isEditing ? (
          <>
            <button
              className="button button--secondary"
              type="button"
              onClick={cancelEditing}
              disabled={pending}
            >
              Cancel
            </button>

            <button
              className="button button--primary"
              type="submit"
              disabled={
                pending ||
                !hasUnsavedChanges
              }
            >
              {pending
                ? 'Saving…'
                : 'Save profile'}
            </button>
          </>
        ) : (
          <button
            className="button button--primary"
            type="button"
            onClick={startEditing}
          >
            Edit profile
          </button>
        )}
      </div>
      </form>

      {message ? (
        <div
          className={
            messageKind === 'success'
              ? 'app-form-message app-form-message--success'
              : 'app-form-message app-form-message--error'
          }
          role={
            messageKind === 'error'
              ? 'alert'
              : 'status'
          }
        >
          {message}
        </div>
      ) : null}
    </div>
  );
}
