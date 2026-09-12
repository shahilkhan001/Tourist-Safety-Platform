'use client';

import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  IncidentConversation,
} from '@/components/incidents/incident-conversation';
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
  touristIncidentStatusBadgeClass,
  touristIncidentStatusLabel,
} from '@/lib/incidents/incident-status';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  useIncidentRealtimeInvalidation,
} from '@/lib/realtime/use-incident-realtime';

interface SosPanelProps {
  accessTokenForTesting?: string;
  safetyOverview?: ReactNode;
}

const LOCATION_TIMEOUT_MS = 5_000;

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
  safetyOverview,
}: SosPanelProps = {}) {
  const clientRequestIdRef =
    useRef<string | null>(null);

  const requestAttemptedRef =
    useRef(false);

  const [confirming, setConfirming] =
    useState(false);

  const [pending, setPending] =
    useState(false);

  const [incidents, setIncidents] =
    useState<IncidentView[]>([]);

  const [incidentsLoaded, setIncidentsLoaded] =
    useState(false);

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
            'Your active incident status could not be loaded right now.',
          );
        }
      } finally {
        if (active) {
          setIncidentsLoaded(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [accessTokenForTesting]);

  useIncidentRealtimeInvalidation({
    scope: 'user',
    accessTokenForTesting,
    onInvalidate: async () => {
      const loaded =
        await fetchOwnIncidents(
          accessTokenForTesting,
        );

      setIncidents(loaded);
    },
  });

  useEffect(() => {
    if (
      !message ||
      messageKind !== 'success'
    ) {
      return;
    }

    const timeoutId =
      window.setTimeout(() => {
        setMessage(null);
      }, 6_000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [message, messageKind]);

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
          : 'This SOS had already been received by the platform. The existing emergency record remains available in Emergency activity.',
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

  const activeIncident =
    [...incidents]
      .filter(
        (incident) =>
          incident.status !== 'CLOSED',
      )
      .sort(
        (left, right) =>
          new Date(
            right.createdAt,
          ).getTime() -
          new Date(
            left.createdAt,
          ).getTime(),
      )[0] ?? null;

  return (
    <section
      className="sos-panel"
      aria-labelledby="sos-panel-title"
    >
      <div className="tourist-dashboard__primary">
        {safetyOverview ? (
          <div className="tourist-dashboard__safety">
            {safetyOverview}
          </div>
        ) : null}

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
        </div>

        {!incidentsLoaded ? (
          <section
            className="tourist-incident-update tourist-incident-update--placeholder"
            aria-label="Incident message status"
          >
            <span className="app-page__eyebrow">
              Incident message
            </span>

            <div className="tourist-incident-update__placeholder-body">
              <strong>
                Checking active incident…
              </strong>
            </div>
          </section>
        ) : activeIncident ? (
          <section
            className="tourist-incident-update"
            aria-labelledby="tourist-incident-update-title"
          >
            <header className="tourist-incident-update__heading">
              <span
                id="tourist-incident-update-title"
                className="app-page__eyebrow"
              >
                Active incident
              </span>

              <span
                className={`incident-status ${touristIncidentStatusBadgeClass(
                  activeIncident.status,
                )}`}
              >
                {touristIncidentStatusLabel(
                  activeIncident.status,
                )}
              </span>
            </header>

            <p className="tourist-incident-update__reference">
              Incident ref{' '}
              <span title={activeIncident.id}>
                {activeIncident.id.slice(0, 8)}
              </span>
            </p>

            <IncidentConversation
              key={activeIncident.id}
              incidentId={activeIncident.id}
              incidentStatus={
                activeIncident.status
              }
              viewer="TOURIST"
              mode="update"
              accessTokenForTesting={
                accessTokenForTesting
              }
            />

          </section>
        ) : (
          <section
            className="tourist-incident-update tourist-incident-update--placeholder"
            aria-label="Incident message status"
          >
            <span className="app-page__eyebrow">
              Incident message
            </span>

            <div className="tourist-incident-update__placeholder-body">
              <strong>
                No active incident
              </strong>

              <p>
                Incident messages become available
                after an SOS is active.
              </p>
            </div>
          </section>
        )}

        <section
          className="tourist-map-placeholder"
          aria-labelledby="tourist-map-placeholder-title"
        >
          <div>
            <span className="app-page__eyebrow">
              Tourist safety map
            </span>

            <h2 id="tourist-map-placeholder-title">
              Map placeholder
            </h2>

            <p>
              The Tourist safety map will be added
              here in a later stage.
            </p>
          </div>
        </section>
      </div>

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


    </section>
  );
}
