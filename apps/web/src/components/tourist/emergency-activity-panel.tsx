'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
} from 'react';
import {
  listMyIncidents,
  type IncidentView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  touristIncidentStatusBadgeClass,
  touristIncidentStatusLabel,
  touristResponderStatusLabel,
} from '@/lib/incidents/incident-status';
import {
  useIncidentRealtimeInvalidation,
} from '@/lib/realtime/use-incident-realtime';

interface EmergencyActivityPanelProps {
  accessTokenForTesting?: string;
}

function formatDateTime(
  value: string,
): string {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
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

export function EmergencyActivityPanel({
  accessTokenForTesting,
}: EmergencyActivityPanelProps = {}) {
  const [incidents, setIncidents] =
    useState<IncidentView[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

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
          setError(
            'Emergency activity could not be loaded right now.',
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
      setError(null);
    },
  });

  async function refreshActivity() {
    setLoading(true);
    setError(null);

    try {
      const loaded =
        await fetchOwnIncidents(
          accessTokenForTesting,
        );

      setIncidents(loaded);
    } catch {
      setError(
        'Emergency activity could not be refreshed right now.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      className="tourist-activity"
      aria-labelledby="tourist-activity-title"
    >
      <header className="tourist-activity__toolbar">
        <div>
          <span className="app-page__eyebrow">
            Incident history
          </span>

          <h2 id="tourist-activity-title">
            Recorded SOS history
          </h2>

          <p>
            Your SOS records are kept here for
            reference.
          </p>
        </div>

        <button
          type="button"
          className="button button--secondary"
          onClick={() => {
            void refreshActivity();
          }}
          disabled={loading}
        >
          {loading
            ? 'Refreshing…'
            : 'Refresh'}
        </button>
      </header>

      {error ? (
        <div
          className="sos-message sos-message--error"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <div
        className="tourist-activity__history"
        aria-busy={loading}
      >
        {loading &&
        incidents.length === 0 ? (
          <div
            className="tourist-activity__empty"
            role="status"
          >
            Loading emergency history…
          </div>
        ) : null}

        {!loading &&
        incidents.length === 0 &&
        !error ? (
          <div className="tourist-activity__empty">
            <strong>
              No SOS history yet
            </strong>

            <p>
              SOS reports you submit will appear
              here.
            </p>
          </div>
        ) : null}

        {incidents.length > 0 ? (
          <div className="tourist-activity__list">
            {incidents.map((incident) => (
              <details
                key={incident.id}
                className="tourist-activity__item"
              >
                <summary className="tourist-activity__summary">
                  <div className="tourist-activity__summary-main">
                    <span
                      className={`incident-status ${touristIncidentStatusBadgeClass(
                        incident.status,
                      )}`}
                    >
                      {touristIncidentStatusLabel(
                        incident.status,
                      )}
                    </span>

                    <strong>
                      SOS emergency
                    </strong>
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

                  <span className="tourist-activity__reference">
                    Ref{' '}
                    {incident.id.slice(
                      0,
                      8,
                    )}
                  </span>

                  <span className="tourist-activity__details-label">
                    View details
                  </span>
                </summary>

                <div className="tourist-activity__details">
                  <dl className="tourist-activity__facts">
                    <div>
                      <dt>Reference</dt>
                      <dd
                        className="incident-reference"
                        title={incident.id}
                      >
                        {incident.id.slice(0, 8)}
                      </dd>
                    </div>

                    <div>
                      <dt>Location</dt>
                      <dd>
                        {incident.location
                          ? `${incident.location.latitude.toFixed(5)}, ${incident.location.longitude.toFixed(5)}`
                          : 'Unavailable'}
                      </dd>
                    </div>

                    <div>
                      <dt>
                        Location source
                      </dt>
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
                          Accuracy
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
                        <dt>
                          Acknowledged
                        </dt>
                        <dd>
                          {formatDateTime(
                            incident
                              .acknowledgement
                              .acknowledgedAt,
                          )}
                        </dd>
                      </div>
                    ) : null}

                    {incident.responderStatus ? (
                      <div>
                        <dt>
                          Responder status
                        </dt>
                        <dd>
                          {touristResponderStatusLabel(
                            incident.responderStatus,
                          )}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <Link
                    className="button button--secondary tourist-activity__conversation-link"
                    href={`/tourist?incident=${encodeURIComponent(
                      incident.id,
                    )}#tourist-incident-update`}
                  >
                    View conversation
                  </Link>
                </div>
              </details>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
