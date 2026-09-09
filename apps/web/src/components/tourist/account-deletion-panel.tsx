'use client';

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ApiRequestError,
  apiRequest,
} from '@/lib/api/client';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';

interface AccountDeletionPanelProps {
  email: string | null;
}

const deletionConfirmation = 'DELETE MY ACCOUNT';

export function AccountDeletionPanel({
  email,
}: AccountDeletionPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] =
    useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] =
    useState<string | null>(null);

  const confirmationMatches =
    confirmation === deletionConfirmation;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (expanded) {
      if (!dialog.open) {
        dialog.showModal();
      }

      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [expanded]);

  function openDeletionForm() {
    setMessage(null);
    setExpanded(true);
  }

  function closeDeletionForm() {
    if (pending) {
      return;
    }

    setExpanded(false);
    setPassword('');
    setConfirmation('');
    setMessage(null);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage(null);

    if (!email) {
      setMessage(
        'This account does not have an email address available for password reauthentication.',
      );
      return;
    }

    if (!password) {
      setMessage(
        'Enter your current password before deleting the account.',
      );
      return;
    }

    if (!confirmationMatches) {
      setMessage(
        `Type ${deletionConfirmation} exactly to continue.`,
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
      /*
       * The password is submitted directly to Supabase.
       * It is never sent to the Tourist Safety API.
       */
      const {
        data: signInData,
        error: signInError,
      } = await client.auth.signInWithPassword({
        email,
        password,
      });

      const accessToken =
        signInData.session?.access_token ?? null;

      if (signInError || !accessToken) {
        setMessage(
          'Password verification failed. Check your current password and try again.',
        );
        return;
      }

      await apiRequest<void>(
        '/api/v1/me/account-deletion',
        {
          method: 'POST',
          accessToken,
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            confirmation: deletionConfirmation,
          }),
        },
      );

      /*
       * The backend returned success only after the provider
       * account deletion and local finalization completed.
       * Clear this browser's local session afterwards.
       */
      await client.auth.signOut({
        scope: 'local',
      });

      window.location.replace('/auth/login');
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.status === 403) {
          setMessage(
            'Recent password authentication could not be confirmed. Verify your password again and retry.',
          );
          return;
        }

        if (error.status === 409) {
          setMessage(
            'Account deletion is already processing or its current state cannot be safely changed. Please retry shortly.',
          );
          return;
        }

        if (error.status === 503) {
          setMessage(
            'Account deletion is temporarily unavailable or could not be completed safely. Your account has not been presented as deleted. You can retry after the service is available.',
          );
          return;
        }
      }

      setMessage(
        'Unable to delete the account right now. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <section
        className="account-danger-zone"
        aria-labelledby="delete-account-title"
      >
        <div className="account-danger-zone__compact">
          <div>
            <span className="account-danger-zone__label">
              Danger zone
            </span>

            <h2 id="delete-account-title">
              Delete account
            </h2>

            <p>
              Permanently remove provider access and current
              Tourist profile data associated with this account.
            </p>
          </div>

          <button
            className="account-danger-trigger"
            type="button"
            onClick={openDeletionForm}
            aria-haspopup="dialog"
          >
            Delete account
          </button>
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className="account-deletion-dialog"
        aria-labelledby="account-deletion-dialog-title"
        aria-describedby="account-deletion-dialog-description"
        onCancel={(event) => {
          event.preventDefault();
          closeDeletionForm();
        }}
      >
        <div className="account-deletion-dialog__surface">
          <header className="account-deletion-dialog__heading">
            <span className="account-danger-zone__label">
              Danger zone
            </span>

            <h2 id="account-deletion-dialog-title">
              Delete your account
            </h2>

            <p>
              Complete both verification steps before this
              irreversible action can be requested.
            </p>
          </header>

          <div className="account-deletion-dialog__body">
            <div className="account-danger-zone__explanation">
              <p id="account-deletion-dialog-description">
                This action permanently removes provider access
                and the current Tourist profile and
                emergency-contact records. Limited audit or
                future safety-operational records may be retained
                where required by platform security, integrity,
                or safety rules.
              </p>
            </div>

            <div className="account-danger-zone__warning">
              <strong>
                This action cannot be undone.
              </strong>

              <p>
                Re-enter your current password, then type the
                exact confirmation phrase before deletion can be
                requested.
              </p>
            </div>

            <form
              className="account-deletion-form"
              onSubmit={handleSubmit}
            >
              <div className="form-field">
                <label htmlFor="delete-account-password">
                  Current password
                </label>

                <input
                  id="delete-account-password"
                  type="password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  autoComplete="current-password"
                  disabled={pending || !email}
                  required
                />

                <p className="account-deletion-field-note">
                  Your password is verified directly with the
                  authentication provider and is not sent to the
                  Tourist Safety API.
                </p>
              </div>

              <div className="form-field">
                <label htmlFor="delete-account-confirmation">
                  Type {deletionConfirmation}
                </label>

                <input
                  id="delete-account-confirmation"
                  type="text"
                  value={confirmation}
                  onChange={(event) =>
                    setConfirmation(event.target.value)
                  }
                  autoComplete="off"
                  spellCheck={false}
                  disabled={pending || !email}
                  required
                />

                <p className="account-deletion-field-note">
                  The phrase must match exactly.
                </p>
              </div>

              {message ? (
                <div
                  className="app-form-message app-form-message--error"
                  role="alert"
                >
                  {message}
                </div>
              ) : null}

              <div className="account-deletion-form__actions">
                <button
                  className="button button--secondary"
                  type="button"
                  onClick={closeDeletionForm}
                  disabled={pending}
                >
                  Cancel
                </button>

                <button
                  className="account-delete-button"
                  type="submit"
                  disabled={
                    pending ||
                    !email ||
                    !password ||
                    !confirmationMatches
                  }
                >
                  {pending
                    ? 'Deleting account…'
                    : 'Delete my account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
