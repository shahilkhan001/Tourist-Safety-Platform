'use client';

import Link from 'next/link';
import {
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  acknowledgeSocIncident,
  listSocIncidents,
  type IncidentPriority,
  type IncidentStatus,
  type SocIncidentView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  INCIDENT_PRIORITY_OPTIONS,
  incidentPriorityLabel,
  incidentPriorityRank,
} from '@/lib/incidents/incident-priority';
import {
  incidentStatusLabel,
} from '@/lib/incidents/incident-status';
import {
  useIncidentRealtimeInvalidation,
} from '@/lib/realtime/use-incident-realtime';

interface IncidentQueueProps {
  accessTokenForTesting?: string;
  incidentDetailHrefForTesting?: string;
  enableRealtimeForTesting?: boolean;
  realtimeBaseUrlForTesting?: string;
}

type IncidentQueueFilter =
  | 'ALL'
  | 'AWAITING_ACKNOWLEDGEMENT'
  | 'ACTIVE_LIFECYCLE'
  | 'COMPLETED'
  | IncidentStatus;

type IncidentPriorityFilter =
  | 'ALL'
  | IncidentPriority;

type IncidentQueueSort =
  | 'NEWEST'
  | 'PRIORITY';

interface SocQueueReturnPosition {
  incidentId: string;
  pageScrollY: number;
  listScrollTop: number;
}

const SOC_QUEUE_HISTORY_POSITION_KEY =
  'touristSafetySocQueuePosition';

function matchesQueueFilter(
  incident: SocIncidentView,
  filter: IncidentQueueFilter,
): boolean {
  switch (filter) {
    case 'ALL':
      return true;

    case 'AWAITING_ACKNOWLEDGEMENT':
      return incident.status === 'REPORTED';

    case 'ACTIVE_LIFECYCLE':
      return (
        incident.status !== 'RESOLVED' &&
        incident.status !== 'CLOSED'
      );

    case 'COMPLETED':
      return (
        incident.status === 'RESOLVED' ||
        incident.status === 'CLOSED'
      );

    default:
      return incident.status === filter;
  }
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
      const createdAtDifference =
        new Date(
          right.createdAt,
        ).getTime() -
        new Date(
          left.createdAt,
        ).getTime();

      if (createdAtDifference !== 0) {
        return createdAtDifference;
      }

      return left.id.localeCompare(
        right.id,
      );
    },
  );
}

function orderVisibleIncidents(
  incidents: SocIncidentView[],
  sort: IncidentQueueSort,
): SocIncidentView[] {
  if (sort === 'NEWEST') {
    return orderIncidents(incidents);
  }

  return [...incidents].sort(
    (left, right) => {
      const priorityDifference =
        incidentPriorityRank(
          left.priority.effectivePriority,
        ) -
        incidentPriorityRank(
          right.priority.effectivePriority,
        );

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      const createdAtDifference =
        new Date(
          right.createdAt,
        ).getTime() -
        new Date(
          left.createdAt,
        ).getTime();

      if (createdAtDifference !== 0) {
        return createdAtDifference;
      }

      return left.id.localeCompare(
        right.id,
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
  enableRealtimeForTesting,
  realtimeBaseUrlForTesting,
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

  const [
    queueFilter,
    setQueueFilter,
  ] = useState<IncidentQueueFilter>(
    'ACTIVE_LIFECYCLE',
  );

  const [
    priorityFilter,
    setPriorityFilter,
  ] = useState<IncidentPriorityFilter>(
    'ALL',
  );

  const [
    queueSort,
    setQueueSort,
  ] = useState<IncidentQueueSort>(
    'NEWEST',
  );

  const queueListRef =
    useRef<HTMLDivElement | null>(
      null,
    );

  const queuePositionRestoredRef =
    useRef(false);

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

  useIncidentRealtimeInvalidation({
    scope: 'soc',
    accessTokenForTesting,
    enableRealtimeForTesting,
    realtimeBaseUrlForTesting,
    onInvalidate: async () => {
      const loaded =
        await fetchQueue(
          accessTokenForTesting,
        );

      setIncidents(
        orderIncidents(loaded),
      );
      setHasSuccessfulLoad(true);
    },
  });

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

      /*
       * The updated lifecycle badge is the success
       * confirmation. Reserve queue-level banners for
       * failures or uncertain acknowledgement results so
       * successful actions do not shift the queue layout.
       */
      setMessage(null);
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

  const activeLifecycleCount =
    incidents.filter(
      (incident) =>
        incident.status !== 'RESOLVED' &&
        incident.status !== 'CLOSED',
    ).length;

  const completedCount =
    incidents.filter(
      (incident) =>
        incident.status === 'RESOLVED' ||
        incident.status === 'CLOSED',
    ).length;

  const visibleIncidents =
    orderVisibleIncidents(
      incidents.filter(
        (incident) =>
          matchesQueueFilter(
            incident,
            queueFilter,
          ) &&
          (
            priorityFilter === 'ALL' ||
            incident.priority
              .effectivePriority ===
              priorityFilter
          ),
      ),
      queueSort,
    );

  function rememberQueuePosition(
    incidentId: string,
  ) {
    const queueList =
      queueListRef.current;

    if (!queueList) {
      return;
    }

    const position:
      SocQueueReturnPosition = {
        incidentId,
        pageScrollY:
          window.scrollY,
        listScrollTop:
          queueList.scrollTop,
      };

    const currentState =
      typeof window.history.state ===
        'object' &&
      window.history.state !== null
        ? (
            window.history.state as Record<
              string,
              unknown
            >
          )
        : {};

    window.history.replaceState(
      {
        ...currentState,
        [SOC_QUEUE_HISTORY_POSITION_KEY]:
          position,
      },
      '',
      window.location.href,
    );
  }

  useEffect(() => {
    if (
      queuePositionRestoredRef.current ||
      !hasSuccessfulLoad ||
      loading ||
      visibleIncidents.length === 0
    ) {
      return;
    }

    const historyState =
      window.history.state;

    if (
      typeof historyState !==
        'object' ||
      historyState === null
    ) {
      queuePositionRestoredRef.current =
        true;
      return;
    }

    const rawPosition = (
      historyState as Record<
        string,
        unknown
      >
    )[
      SOC_QUEUE_HISTORY_POSITION_KEY
    ];

    if (
      typeof rawPosition !==
        'object' ||
      rawPosition === null
    ) {
      queuePositionRestoredRef.current =
        true;
      return;
    }

    const position =
      rawPosition as Partial<
        SocQueueReturnPosition
      >;

    if (
      typeof position.incidentId !==
        'string' ||
      typeof position.pageScrollY !==
        'number' ||
      typeof position.listScrollTop !==
        'number' ||
      !Number.isFinite(
        position.pageScrollY,
      ) ||
      !Number.isFinite(
        position.listScrollTop,
      )
    ) {
      queuePositionRestoredRef.current =
        true;
      return;
    }

    const incidentStillVisible =
      visibleIncidents.some(
        (incident) =>
          incident.id ===
          position.incidentId,
      );

    if (!incidentStillVisible) {
      queuePositionRestoredRef.current =
        true;
      return;
    }

    queuePositionRestoredRef.current =
      true;

    let firstFrame = 0;
    let secondFrame = 0;

    firstFrame =
      window.requestAnimationFrame(
        () => {
          secondFrame =
            window.requestAnimationFrame(
              () => {
                const queueList =
                  queueListRef.current;

                if (!queueList) {
                  return;
                }

                queueList.scrollTop =
                  Math.max(
                    0,
                    position.listScrollTop ??
                      0,
                  );

                window.scrollTo({
                  top: Math.max(
                    0,
                    position.pageScrollY ??
                      0,
                  ),
                  left: 0,
                  behavior: 'auto',
                });
              },
            );
        },
      );

    return () => {
      window.cancelAnimationFrame(
        firstFrame,
      );
      window.cancelAnimationFrame(
        secondFrame,
      );
    };
  }, [
    hasSuccessfulLoad,
    loading,
    visibleIncidents,
  ]);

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
            Newest operational records with direct access
            to each incident timeline and permitted next action.
          </p>
        </div>

        <div className="soc-incident-queue__controls">
          <div className="soc-queue-filter-toolbar">
            <label className="soc-queue-filter-control">
              <span>Queue filter</span>

              <select
                value={queueFilter}
                onChange={(event) => {
                  setQueueFilter(
                    event.target
                      .value as IncidentQueueFilter,
                  );
                }}
                disabled={!hasSuccessfulLoad}
              >
                <optgroup label="Queue views">
                  <option value="ACTIVE_LIFECYCLE">
                    Active lifecycle
                  </option>

                  <option value="ALL">
                    All incidents
                  </option>

                  <option value="AWAITING_ACKNOWLEDGEMENT">
                    Awaiting acknowledgement
                  </option>

                  <option value="COMPLETED">
                    Completed
                  </option>
                </optgroup>

                <optgroup label="Exact status">
                  <option value="REPORTED">
                    Received
                  </option>

                  <option value="ACKNOWLEDGED">
                    Acknowledged
                  </option>

                  <option value="TRIAGED">
                    Triaged
                  </option>

                  <option value="ASSIGNED">
                    Assigned
                  </option>

                  <option value="RESPONDING">
                    Responding
                  </option>

                  <option value="RESOLVED">
                    Resolved
                  </option>

                  <option value="CLOSED">
                    Closed
                  </option>
                </optgroup>
              </select>
            </label>

            <label className="soc-queue-filter-control">
              <span>Priority filter</span>

              <select
                value={priorityFilter}
                onChange={(event) => {
                  setPriorityFilter(
                    event.target
                      .value as IncidentPriorityFilter,
                  );
                }}
                disabled={!hasSuccessfulLoad}
              >
                <option value="ALL">
                  All priorities
                </option>

                {INCIDENT_PRIORITY_OPTIONS.map(
                  (priority) => (
                    <option
                      key={priority}
                      value={priority}
                    >
                      {incidentPriorityLabel(
                        priority,
                      )}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label className="soc-queue-filter-control">
              <span>Sort</span>

              <select
                value={queueSort}
                onChange={(event) => {
                  setQueueSort(
                    event.target
                      .value as IncidentQueueSort,
                  );
                }}
                disabled={!hasSuccessfulLoad}
              >
                <option value="NEWEST">
                  Newest first
                </option>
                <option value="PRIORITY">
                  Priority — critical first
                </option>
              </select>
            </label>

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

          {hasSuccessfulLoad ? (
            <span className="soc-queue-filter-summary">
              Showing {visibleIncidents.length} of{' '}
              {incidents.length} incidents
            </span>
          ) : null}
        </div>
      </div>

      {hasSuccessfulLoad ? (
        <div
          className="dashboard-metrics soc-dashboard-metrics"
          aria-label="Incident queue summary"
          aria-live="polite"
        >
          <button
            type="button"
            className={`dashboard-metric dashboard-metric--interactive${
              queueFilter === 'ALL'
                ? ' dashboard-metric--selected'
                : ''
            }`}
            onClick={() => {
              setQueueFilter('ALL');
            }}
            aria-pressed={queueFilter === 'ALL'}
          >
            <span>All incidents</span>
            <strong>{incidents.length}</strong>
            <small>
              All platform records
            </small>
          </button>

          <button
            type="button"
            className={`dashboard-metric dashboard-metric--interactive dashboard-metric--urgent${
              queueFilter ===
              'AWAITING_ACKNOWLEDGEMENT'
                ? ' dashboard-metric--selected'
                : ''
            }`}
            onClick={() => {
              setQueueFilter(
                'AWAITING_ACKNOWLEDGEMENT',
              );
            }}
            aria-pressed={
              queueFilter ===
              'AWAITING_ACKNOWLEDGEMENT'
            }
          >
            <span>Awaiting acknowledgement</span>
            <strong>{reportedCount}</strong>
            <small>
              Requires SOC review
            </small>
          </button>

          <button
            type="button"
            className={`dashboard-metric dashboard-metric--interactive${
              queueFilter === 'ACTIVE_LIFECYCLE'
                ? ' dashboard-metric--selected'
                : ''
            }`}
            onClick={() => {
              setQueueFilter(
                'ACTIVE_LIFECYCLE',
              );
            }}
            aria-pressed={
              queueFilter === 'ACTIVE_LIFECYCLE'
            }
          >
            <span>Active lifecycle</span>
            <strong>{activeLifecycleCount}</strong>
            <small>
              Not resolved or closed
            </small>
          </button>

          <button
            type="button"
            className={`dashboard-metric dashboard-metric--interactive${
              queueFilter === 'COMPLETED'
                ? ' dashboard-metric--selected'
                : ''
            }`}
            onClick={() => {
              setQueueFilter('COMPLETED');
            }}
            aria-pressed={
              queueFilter === 'COMPLETED'
            }
          >
            <span>Completed</span>
            <strong>{completedCount}</strong>
            <small>
              Resolved or closed records
            </small>
          </button>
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

      {hasSuccessfulLoad &&
      !loading &&
      incidents.length > 0 &&
      visibleIncidents.length === 0 ? (
        <div className="soc-queue-empty soc-queue-empty--filtered">
          <strong>
            No incidents match this view
          </strong>

          <p>
            Choose another lifecycle view or exact
            status to review other persisted records.
          </p>
        </div>
      ) : null}

      {visibleIncidents.length > 0 ? (
        <div
          ref={queueListRef}
          className="soc-incident-list"
        >
          {visibleIncidents.map(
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
                  <div className="soc-incident-card__identity">
                    <div className="soc-incident-card__badges">
                      <span
                        className={`incident-status incident-status--${incident.status.toLowerCase()}`}
                      >
                        {incidentStatusLabel(
                          incident.status,
                        )}
                      </span>

                      <span
                        className={`incident-priority incident-priority--${incident.priority.effectivePriority.toLowerCase()}`}
                      >
                        Priority:{' '}
                        {incidentPriorityLabel(
                          incident.priority
                            .effectivePriority,
                        )}
                      </span>

                      {incident.priority.override ? (
                        <span className="incident-priority-override">
                          Operator override
                        </span>
                      ) : null}
                    </div>

                    <h3>
                      SOS emergency
                    </h3>

                    <time
                      className="soc-incident-card__timestamp"
                      dateTime={
                        incident.createdAt
                      }
                    >
                      {formatDateTime(
                        incident.createdAt,
                      )}
                    </time>
                  </div>
                </div>

                <dl className="incident-facts incident-facts--soc">
                  <div>
                    <dt>Incident ID</dt>
                    <dd
                      className="soc-incident-identifier soc-incident-identifier--compact"
                      title={incident.id}
                    >
                      {incident.id}
                    </dd>
                  </div>

                  <div>
                    <dt>Tourist user ID</dt>
                    <dd
                      className="soc-incident-identifier soc-incident-identifier--compact"
                      title={incident.touristUserId}
                    >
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
                      <dd
                        className="soc-incident-identifier"
                        title={
                          incident.assignment
                            .responderUserId
                        }
                      >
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
                      className="button soc-acknowledge-button"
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
                    className="button button--secondary soc-open-incident-button"
                    onClick={() => {
                      rememberQueuePosition(
                        incident.id,
                      );
                    }}
                  >
                    Open incident
                  </Link>
                </div>
              </article>
            ),
          )}
        </div>
      ) : null}

    </section>
  );
}
