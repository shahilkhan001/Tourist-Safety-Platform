'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  listSocResponders,
  updateSocResponderAvailability,
  type ResponderAvailability,
  type SocResponderOptionView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';

interface ResponderManagementProps {
  accessTokenForTesting?: string;
}

function responderIdentityLabel(
  responder: SocResponderOptionView,
): string {
  if (
    responder.displayName &&
    responder.teamLabel
  ) {
    return `${responder.displayName} · ${responder.teamLabel}`;
  }

  return (
    responder.displayName ??
    responder.teamLabel ??
    responder.userId
  );
}

export function ResponderManagement({
  accessTokenForTesting,
}: ResponderManagementProps) {
  const [responders, setResponders] =
    useState<SocResponderOptionView[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState<string | null>(null);

  const [
    availabilityNotes,
    setAvailabilityNotes,
  ] = useState<Record<string, string>>({});

  const [
    pendingResponderUserId,
    setPendingResponderUserId,
  ] = useState<string | null>(null);

  const [message, setMessage] =
    useState<string | null>(null);

  const [messageKind, setMessageKind] =
    useState<'success' | 'error'>(
      'success',
    );

  useEffect(() => {
    if (!message) {
      return;
    }

    const timeoutId =
      window.setTimeout(
        () => {
          setMessage(null);
        },
        messageKind === 'error'
          ? 6000
          : 4000,
      );

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    message,
    messageKind,
  ]);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const accessToken =
          await getBrowserAccessToken(
            accessTokenForTesting,
          );

        const loaded =
          await listSocResponders(
            accessToken,
          );

        if (!active) {
          return;
        }

        setResponders(loaded);
        setLoadError(null);
      } catch {
        if (active) {
          setLoadError(
            'Responder availability could not be loaded.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [
    accessTokenForTesting,
  ]);

  async function updateAvailability(
    responder: SocResponderOptionView,
    availability: ResponderAvailability,
  ) {
    if (
      pendingResponderUserId !== null
    ) {
      return;
    }

    const trimmedNote =
      (
        availabilityNotes[
          responder.userId
        ] ?? ''
      ).trim();

    if (!trimmedNote) {
      setMessageKind('error');
      setMessage(
        'Enter an operational reason before changing responder availability.',
      );
      return;
    }

    if (
      responder.availability ===
      availability
    ) {
      setMessageKind('success');
      setMessage(
        `Responder is already ${availability.toLowerCase()}.`,
      );
      return;
    }

    setPendingResponderUserId(
      responder.userId,
    );
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const result =
        await updateSocResponderAvailability(
          responder.userId,
          {
            availability,
            note: trimmedNote,
          },
          accessToken,
        );

      const refreshed =
        await listSocResponders(
          accessToken,
        );

      setResponders(refreshed);
      setLoadError(null);

      setAvailabilityNotes(
        (current) => {
          const next = {
            ...current,
          };
          delete next[
            responder.userId
          ];
          return next;
        },
      );

      setMessageKind('success');
      setMessage(
        result.changed
          ? `Responder availability changed to ${availability.toLowerCase()}.`
          : 'This responder availability was already recorded.',
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'The platform did not confirm the responder availability change. Refresh before retrying.',
      );
    } finally {
      setPendingResponderUserId(
        null,
      );
    }
  }

  if (loading) {
    return (
      <div
        className="app-loading-state"
        role="status"
        aria-live="polite"
      >
        <span
          className="app-loading-state__indicator"
          aria-hidden="true"
        />
        <div>
          <strong>
            Loading responders
          </strong>
          <p>
            Retrieving current responder
            availability and operational state.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section
      className="soc-responder-availability"
      aria-labelledby="soc-responder-availability-title"
    >
      <div className="soc-responder-availability__heading">
        <div>
          <span className="app-page__eyebrow">
            Responder operations
          </span>
          <h2 id="soc-responder-availability-title">
            Responder availability
          </h2>
          <p>
            Manage each active responder&apos;s base
            availability. Incident assignment state is
            derived separately.
          </p>
        </div>

        <span className="soc-responder-availability__count">
          {responders.length}{' '}
          {responders.length === 1
            ? 'responder'
            : 'responders'}
        </span>
      </div>

      {message ? (
        <div
          className={`sos-message sos-message--${messageKind}`}
          role={
            messageKind === 'error'
              ? 'alert'
              : 'status'
          }
        >
          {message}
        </div>
      ) : null}

      {loadError ? (
        <div
          className="sos-message sos-message--error"
          role="alert"
        >
          {loadError}
        </div>
      ) : responders.length > 0 ? (
        <div className="soc-responder-availability__list">
          {responders.map(
            (responder) => {
              const nextAvailability:
                ResponderAvailability =
                  responder.availability ===
                  'AVAILABLE'
                    ? 'UNAVAILABLE'
                    : 'AVAILABLE';

              const isPending =
                pendingResponderUserId ===
                responder.userId;

              return (
                <article
                  key={responder.userId}
                  className="soc-responder-availability__item"
                >
                  <div className="soc-responder-availability__identity">
                    <div>
                      <strong>
                        {responderIdentityLabel(
                          responder,
                        )}
                      </strong>
                      <span>
                        Operational state:{' '}
                        {responder.operationalState
                          .toLowerCase()
                          .replaceAll(
                            '_',
                            ' ',
                          )}
                      </span>
                    </div>

                    <span
                      className={`soc-responder-availability__badge soc-responder-availability__badge--${responder.availability.toLowerCase()}`}
                    >
                      {responder.availability
                        .toLowerCase()}
                    </span>
                  </div>

                  <label className="form-field">
                    <span>
                      Availability change reason
                    </span>
                    <input
                      type="text"
                      value={
                        availabilityNotes[
                          responder.userId
                        ] ?? ''
                      }
                      onChange={(event) => {
                        setAvailabilityNotes(
                          (current) => ({
                            ...current,
                            [responder.userId]:
                              event.target.value,
                          }),
                        );
                      }}
                      maxLength={2000}
                      disabled={
                        pendingResponderUserId !==
                        null
                      }
                      placeholder={`Reason for marking ${responder.displayName ?? 'this responder'} ${nextAvailability.toLowerCase()}.`}
                    />
                  </label>

                  <button
                    type="button"
                    className="button button--secondary soc-responder-availability__action"
                    onClick={() => {
                      void updateAvailability(
                        responder,
                        nextAvailability,
                      );
                    }}
                    disabled={
                      pendingResponderUserId !==
                        null ||
                      !(
                        availabilityNotes[
                          responder.userId
                        ] ?? ''
                      ).trim()
                    }
                  >
                    {isPending
                      ? 'Recording…'
                      : `Mark ${nextAvailability.toLowerCase()}`}
                  </button>
                </article>
              );
            },
          )}
        </div>
      ) : (
        <p className="soc-responder-availability__empty">
          No active responder accounts are available
          for management.
        </p>
      )}
    </section>
  );
}
