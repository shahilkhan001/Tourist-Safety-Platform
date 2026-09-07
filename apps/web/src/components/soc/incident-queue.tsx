'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
} from 'react';
import {
  acknowledgeSocIncident,
  listSocIncidents,
  type IncidentStatus,
  type SocIncidentView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  incidentStatusLabel,
} from '@/lib/incidents/incident-status';

interface IncidentQueueProps {
  accessTokenForTesting?: string;
  incidentDetailHrefForTesting?: string;
}

const statusOrder:
  Record<IncidentStatus, number> = {
    REPORTED: 0,
    ACKNOWLEDGED: 1,
    TRIAGED: 2,
    ASSIGNED: 3,
    RESPONDING: 4,
    RESOLVED: 5,
    CLOSED: 6,
  };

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
      const statusDifference =
        statusOrder[left.status] -
        statusOrder[right.status];

      if (statusDifference !== 0) {
        return statusDifference;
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
  incidentDetailHrefForTesting,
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

  const [
    hasSuccessfulLoad,
    setHasSuccessfulLoad,
  ] = useState(false);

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
          setHasSuccessfulLoad(true);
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
      setHasSuccessfulLoad(true);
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
    if (acknowledgingIncidentId) {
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
        'The platform did not confirm whether this acknowledgement was recorded. Refresh the queue before retrying.',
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
            SOS operations
          </h2>

          <p>
            Review persisted incidents across the
            backend-controlled operational lifecycle.
            Open an incident for its timeline and
            permitted next action.
          </p>
        </div>

        <div className="soc-incident-queue__controls">
          {hasSuccessfulLoad ? (
            <div className="soc-queue-summary">
              <span>Awaiting acknowledgement</span>
              <strong>{reportedCount}</strong>
            </div>
          ) : null}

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

      {hasSuccessfulLoad &&
      !loading &&
      incidents.length === 0 ? (
        <div className="soc-queue-empty">
          <strong>
            No persisted SOS incidents
          </strong>
          <p>
            This is an empty platform queue, not a
            claim that no real-world emergency or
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
                      {incidentStatusLabel(
                        incident.status,
                      )}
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
                      {incident.touristUserId}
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

                  {incident.assignment ? (
                    <div>
                      <dt>
                        Assigned responder
                      </dt>
                      <dd>
                        {
                          incident.assignment
                            .responderUserId
                        }
                      </dd>
                    </div>
                  ) : null}

                  {incident.resolvedAt ? (
                    <div>
                      <dt>Resolved at</dt>
                      <dd>
                        {formatDateTime(
                          incident.resolvedAt,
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
                  ) : null}

                  <Link
                    href={
                      incidentDetailHrefForTesting ??
                      `/soc/incidents/${incident.id}`
                    }
                    className="button button--secondary"
                  >
                    Open incident
                  </Link>
                </div>
              </article>
            ),
          )}
        </div>
      ) : null}

      <p className="soc-incident-queue__notice">
        Platform lifecycle state records operational
        actions taken in this system. It must not be
        interpreted as proof of external-agency
        dispatch, physical responder arrival, or
        real-world safety.
      </p>
    </section>
  );
}
