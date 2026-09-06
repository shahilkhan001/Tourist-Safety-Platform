'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ApiRequestError,
} from '@/lib/api/client';
import {
  listMyIncidents,
  submitSos,
  type IncidentView,
  type SosLocationInput,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';

interface SosPanelProps {
  accessTokenForTesting?: string;
}

const LOCATION_TIMEOUT_MS = 5_000;

function shortIncidentId(
  id: string,
): string {
  if (id.length <= 18) {
    return id;
  }

  return `${id.slice(0, 8)}…${id.slice(-6)}`;
}

function formatDateTime(
  value: string,
): string {
  const parsed = new Date(value);

  if (
    Number.isNaN(parsed.getTime())
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    undefined,
    {
      dateStyle: 'medium',
      timeStyle: 'medium',
    },
  ).format(parsed);
}

function acquireEmergencyLocation():
  Promise<SosLocationInput | undefined> {
  if (
    typeof navigator === 'undefined' ||
    !('geolocation' in navigator)
  ) {
    return Promise.resolve(undefined);
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const timestamp =
          Number.isFinite(
            position.timestamp,
          ) &&
          position.timestamp > 0
            ? position.timestamp
            : Date.now();

        resolve({
          latitude:
            position.coords.latitude,
          longitude:
            position.coords.longitude,
          accuracyM:
            Math.max(
              0,
              position.coords.accuracy,
            ),
          capturedAt:
            new Date(
              timestamp,
            ).toISOString(),
        });
      },
      () => {
        /*
         * Location failure must never prevent SOS persistence.
         * The backend can still fall back to CurrentLocation.
         */
        resolve(undefined);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10_000,
        timeout:
          LOCATION_TIMEOUT_MS,
      },
    );
  });
}

async function fetchOwnIncidents(
  accessTokenForTesting?: string,
): Promise<IncidentView[]> {
  const accessToken =
    await getBrowserAccessToken(
      accessTokenForTesting,
    );

  return listMyIncidents(
    accessToken,
  );
}

export function SosPanel({
  accessTokenForTesting,
}: SosPanelProps = {}) {
  const clientRequestIdRef =
    useRef<string | null>(null);

  const requestAttemptedRef =
    useRef(false);

  const [confirming, setConfirming] =
    useState(false);

  const [pending, setPending] =
    useState(false);

  const [loadingIncidents, setLoadingIncidents] =
    useState(true);

  const [incidents, setIncidents] =
    useState<IncidentView[]>([]);

  const [message, setMessage] =
    useState<string | null>(null);

  const [messageKind, setMessageKind] =
    useState<
      'success' | 'error' | 'info'
    >('info');

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const loaded =
          await fetchOwnIncidents(
            accessTokenForTesting,
          );

        if (active) {
          setIncidents(loaded);
        }
      } catch {
        if (active) {
          setMessageKind('error');
          setMessage(
            'Your previous SOS status could not be loaded right now.',
          );
        }
      } finally {
        if (active) {
          setLoadingIncidents(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [accessTokenForTesting]);

  function beginConfirmation() {
    if (!clientRequestIdRef.current) {
      clientRequestIdRef.current =
        crypto.randomUUID();

      requestAttemptedRef.current =
        false;
    }

    setMessage(null);
    setConfirming(true);
  }

  function cancelConfirmation() {
    if (pending) {
      return;
    }

    /*
     * Before any network attempt, cancellation can discard the
     * request ID. After an attempted submission, retain it so a
     * later retry cannot accidentally duplicate an SOS whose
     * response may have been lost.
     */
    if (
      !requestAttemptedRef.current
    ) {
      clientRequestIdRef.current =
        null;
    }

    setConfirming(false);
    setMessage(null);
  }

  async function refreshStatus() {
    setLoadingIncidents(true);
    setMessage(null);

    try {
      const loaded =
        await fetchOwnIncidents(
          accessTokenForTesting,
        );

      setIncidents(loaded);
    } catch {
      setMessageKind('error');
      setMessage(
        'SOS status could not be refreshed. Please try again.',
      );
    } finally {
      setLoadingIncidents(false);
    }
  }

  async function confirmSos() {
    if (pending) {
      return;
    }

    const clientRequestId =
      clientRequestIdRef.current ??
      crypto.randomUUID();

    clientRequestIdRef.current =
      clientRequestId;

    setPending(true);
    setMessageKind('info');
    setMessage(
      'Preparing SOS. The platform will still submit it if a fresh location cannot be obtained.',
    );

    try {
      const location =
        await acquireEmergencyLocation();

      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      requestAttemptedRef.current =
        true;

      const result =
        await submitSos(
          {
            clientRequestId,
            ...(location
              ? {
                  location,
                }
              : {}),
          },
          accessToken,
        );

      setIncidents((current) => [
        result.incident,
        ...current.filter(
          (incident) =>
            incident.id !==
            result.incident.id,
        ),
      ]);

      setMessageKind('success');
      setMessage(
        result.created
          ? 'SOS received by the platform. Your emergency report is stored. This does not mean an external responder has been dispatched.'
          : 'This SOS had already been received by the platform. The existing emergency record is shown below.',
      );

      setConfirming(false);
      clientRequestIdRef.current =
        null;
      requestAttemptedRef.current =
        false;
    } catch (error) {
      setMessageKind('error');

      if (
        error instanceof
          ApiRequestError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        setMessage(
          'Your authenticated session cannot submit SOS right now. Sign in again and retry.',
        );
      } else if (
        error instanceof
          ApiRequestError &&
        error.status === 400
      ) {
        setMessage(
          'The SOS request could not be validated. Retry the same emergency request.',
        );
      } else {
        setMessage(
          'The SOS confirmation response was not received. Retry this same SOS request; the platform will use the same request ID to prevent duplication.',
        );
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className="sos-panel"
      aria-labelledby="sos-panel-title"
    >
      <div className="sos-panel__hero">
        <div>
          <span className="sos-panel__label">
            Emergency SOS
          </span>

          <h2 id="sos-panel-title">
            Request safety assistance
          </h2>

          <p>
            Use SOS for an urgent safety
            situation. The report is persisted
            by the platform even when a fresh
            browser location cannot be obtained.
          </p>
        </div>

        {!confirming ? (
          <button
            type="button"
            className="sos-primary-button"
            onClick={beginConfirmation}
            disabled={pending}
          >
            SOS
            <span>
              Start emergency report
            </span>
          </button>
        ) : null}
      </div>

      {confirming ? (
        <div
          className="sos-confirmation"
          role="group"
          aria-labelledby="sos-confirm-title"
        >
          <div>
            <span className="sos-confirmation__label">
              Confirmation required
            </span>

            <h3 id="sos-confirm-title">
              Send this SOS now?
            </h3>

            <p>
              Confirm only for an urgent safety
              situation. The platform will try
              briefly to attach your current
              browser location, but location
              failure will not block the SOS.
            </p>
          </div>

          <div className="sos-confirmation__actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={cancelConfirmation}
              disabled={pending}
            >
              Cancel
            </button>

            <button
              type="button"
              className="sos-confirm-button"
              onClick={() => {
                void confirmSos();
              }}
              disabled={pending}
            >
              {pending
                ? 'Sending SOS…'
                : 'Confirm and send SOS'}
            </button>
          </div>
        </div>
      ) : null}

      {message ? (
        <div
          className={`sos-message sos-message--${messageKind}`}
          role={
            messageKind === 'error'
              ? 'alert'
              : 'status'
          }
          aria-live={
            messageKind === 'error'
              ? 'assertive'
              : 'polite'
          }
        >
          {message}
        </div>
      ) : null}

      <div className="sos-history">
        <div className="sos-history__heading">
          <div>
            <span className="app-page__eyebrow">
              SOS status
            </span>
            <h3>Your emergency reports</h3>
          </div>

          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              void refreshStatus();
            }}
            disabled={
              loadingIncidents ||
              pending
            }
          >
            {loadingIncidents
              ? 'Refreshing…'
              : 'Refresh status'}
          </button>
        </div>

        {!loadingIncidents &&
        incidents.length === 0 ? (
          <div className="sos-history__empty">
            <strong>
              No SOS reports recorded
            </strong>
            <p>
              Emergency reports you submit will
              appear here with their persisted
              platform status.
            </p>
          </div>
        ) : null}

        {incidents.length > 0 ? (
          <div className="sos-history__list">
            {incidents.map((incident) => (
              <article
                key={incident.id}
                className="sos-incident-card"
              >
                <div className="sos-incident-card__top">
                  <div>
                    <span
                      className={`incident-status incident-status--${incident.status.toLowerCase()}`}
                    >
                      {incident.status ===
                      'ACKNOWLEDGED'
                        ? 'Acknowledged'
                        : 'Received'}
                    </span>

                    <h4>SOS emergency</h4>
                  </div>

                  <time
                    dateTime={
                      incident.createdAt
                    }
                  >
                    {formatDateTime(
                      incident.createdAt,
                    )}
                  </time>
                </div>

                <p>
                  {incident.status ===
                  'ACKNOWLEDGED'
                    ? 'Acknowledged by the Safety Operations Center. This status does not by itself mean an external responder has been dispatched.'
                    : 'SOS received by the platform and awaiting Safety Operations Center acknowledgement.'}
                </p>

                <dl className="incident-facts">
                  <div>
                    <dt>Reference</dt>
                    <dd title={incident.id}>
                      {shortIncidentId(
                        incident.id,
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt>Location</dt>
                    <dd>
                      {incident.location
                        ? `${incident.location.latitude.toFixed(5)}, ${incident.location.longitude.toFixed(5)}`
                        : 'No location snapshot available'}
                    </dd>
                  </div>

                  <div>
                    <dt>Location source</dt>
                    <dd>
                      {incident.location
                        ? incident.location.source ===
                          'SOS_SUBMISSION'
                          ? 'Fresh SOS location'
                          : 'Latest saved location'
                        : 'Unavailable'}
                    </dd>
                  </div>

                  {incident.location ? (
                    <div>
                      <dt>
                        Location accuracy
                      </dt>
                      <dd>
                        ±
                        {Math.round(
                          incident.location
                            .accuracyM,
                        )}{' '}
                        m
                      </dd>
                    </div>
                  ) : null}

                  {incident.acknowledgement ? (
                    <div>
                      <dt>Acknowledged at</dt>
                      <dd>
                        {formatDateTime(
                          incident
                            .acknowledgement
                            .acknowledgedAt,
                        )}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </article>
            ))}
          </div>
        ) : null}
      </div>

      <p className="sos-panel__disclaimer">
        This engineering platform does not
        replace police, medical, fire, rescue,
        or disaster authorities. Contact the
        appropriate local emergency service when
        you are able to do so.
      </p>
    </section>
  );
}
