'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  acknowledgeSocIncident,
  listSocIncidents,
  type SocIncidentView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';

interface IncidentQueueProps {
  accessTokenForTesting?: string;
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

function orderIncidents(
  incidents: SocIncidentView[],
): SocIncidentView[] {
  return [...incidents].sort(
    (left, right) => {
      if (
        left.status !==
        right.status
      ) {
        return left.status ===
          'REPORTED'
          ? -1
          : 1;
      }

      return (
        new Date(
          left.createdAt,
        ).getTime() -
        new Date(
          right.createdAt,
        ).getTime()
      );
    },
  );
}

async function fetchQueue(
  accessTokenForTesting?: string,
): Promise<SocIncidentView[]> {
  const accessToken =
    await getBrowserAccessToken(
      accessTokenForTesting,
    );

  return listSocIncidents(
    accessToken,
  );
}

export function IncidentQueue({
  accessTokenForTesting,
}: IncidentQueueProps = {}) {
  const [incidents, setIncidents] =
    useState<SocIncidentView[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [
    acknowledgingIncidentId,
    setAcknowledgingIncidentId,
  ] = useState<string | null>(
    null,
  );

  const [message, setMessage] =
    useState<string | null>(null);

  const [messageKind, setMessageKind] =
    useState<'success' | 'error'>(
      'success',
    );

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const loaded =
          await fetchQueue(
            accessTokenForTesting,
          );

        if (active) {
          setIncidents(
            orderIncidents(loaded),
          );
        }
      } catch {
        if (active) {
          setMessageKind('error');
          setMessage(
            'The persisted incident queue could not be loaded.',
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

  async function refreshQueue() {
    setLoading(true);
    setMessage(null);

    try {
      const loaded =
        await fetchQueue(
          accessTokenForTesting,
        );

      setIncidents(
        orderIncidents(loaded),
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'The incident queue could not be refreshed.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function acknowledge(
    incidentId: string,
  ) {
    if (
      acknowledgingIncidentId
    ) {
      return;
    }

    setAcknowledgingIncidentId(
      incidentId,
    );
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const result =
        await acknowledgeSocIncident(
          incidentId,
          accessToken,
        );

      setIncidents((current) =>
        orderIncidents(
          current.map((incident) =>
            incident.id ===
            result.incident.id
              ? result.incident
              : incident,
          ),
        ),
      );

      setMessageKind('success');
      setMessage(
        result.changed
          ? 'Incident acknowledged in the platform.'
          : 'This incident had already been acknowledged.',
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'The incident could not be acknowledged. Refresh the queue and try again.',
      );
    } finally {
      setAcknowledgingIncidentId(
        null,
      );
    }
  }

  const reportedCount =
    incidents.filter(
      (incident) =>
        incident.status === 'REPORTED',
    ).length;

  return (
    <section
      className="soc-incident-queue"
      aria-labelledby="soc-queue-title"
    >
      <div className="soc-incident-queue__heading">
        <div>
          <span className="app-page__eyebrow">
            Persisted incident queue
          </span>

          <h2 id="soc-queue-title">
            SOS monitoring
          </h2>

          <p>
            This queue contains actual persisted
            Stage 7 SOS records. Reported
            incidents are shown before already
            acknowledged incidents.
          </p>
        </div>

        <div className="soc-incident-queue__controls">
          <div className="soc-queue-summary">
            <span>Awaiting acknowledgement</span>
            <strong>{reportedCount}</strong>
          </div>

          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              void refreshQueue();
            }}
            disabled={
              loading ||
              Boolean(
                acknowledgingIncidentId,
              )
            }
          >
            {loading
              ? 'Refreshing…'
              : 'Refresh queue'}
          </button>
        </div>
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

      {!loading &&
      incidents.length === 0 ? (
        <div className="soc-queue-empty">
          <strong>
            No persisted SOS incidents
          </strong>
          <p>
            This is an empty queue, not a claim
            that no real-world emergency or
            hazard exists.
          </p>
        </div>
      ) : null}

      {incidents.length > 0 ? (
        <div className="soc-incident-list">
          {incidents.map(
            (incident) => (
              <article
                key={incident.id}
                className={
                  incident.status ===
                  'REPORTED'
                    ? 'soc-incident-card soc-incident-card--reported'
                    : 'soc-incident-card'
                }
              >
                <div className="soc-incident-card__top">
                  <div>
                    <span
                      className={`incident-status incident-status--${incident.status.toLowerCase()}`}
                    >
                      {incident.status ===
                      'REPORTED'
                        ? 'Needs acknowledgement'
                        : 'Acknowledged'}
                    </span>

                    <h3>
                      SOS emergency
                    </h3>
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

                <dl className="incident-facts incident-facts--soc">
                  <div>
                    <dt>Incident ID</dt>
                    <dd>{incident.id}</dd>
                  </div>

                  <div>
                    <dt>Tourist user ID</dt>
                    <dd>
                      {
                        incident.touristUserId
                      }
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
                        ? incident.location
                            .source ===
                          'SOS_SUBMISSION'
                          ? 'Fresh SOS location'
                          : 'Latest saved location'
                        : 'Unavailable'}
                    </dd>
                  </div>

                  {incident.location ? (
                    <>
                      <div>
                        <dt>
                          Accuracy
                        </dt>
                        <dd>
                          ±
                          {Math.round(
                            incident
                              .location
                              .accuracyM,
                          )}{' '}
                          m
                        </dd>
                      </div>

                      <div>
                        <dt>
                          Location captured
                        </dt>
                        <dd>
                          {formatDateTime(
                            incident
                              .location
                              .capturedAt,
                          )}
                        </dd>
                      </div>
                    </>
                  ) : null}

                  {incident
                    .acknowledgement ? (
                    <div>
                      <dt>
                        Acknowledged at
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
                </dl>

                <div className="soc-incident-card__actions">
                  {incident.status ===
                  'REPORTED' ? (
                    <button
                      type="button"
                      className="sos-confirm-button"
                      onClick={() => {
                        void acknowledge(
                          incident.id,
                        );
                      }}
                      disabled={
                        Boolean(
                          acknowledgingIncidentId,
                        )
                      }
                    >
                      {acknowledgingIncidentId ===
                      incident.id
                        ? 'Acknowledging…'
                        : 'Acknowledge SOS'}
                    </button>
                  ) : (
                    <span className="soc-acknowledged-note">
                      Acknowledgement recorded
                    </span>
                  )}
                </div>
              </article>
            ),
          )}
        </div>
      ) : null}

      <p className="soc-incident-queue__notice">
        Acknowledgement records that an SOC user
        has seen the persisted incident. It does
        not by itself represent responder
        dispatch, rescue acceptance, or external
        agency integration.
      </p>
    </section>
  );
}
