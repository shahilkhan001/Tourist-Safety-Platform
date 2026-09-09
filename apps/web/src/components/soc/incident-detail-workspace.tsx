'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
} from 'react';
import {
  ApiRequestError,
} from '@/lib/api/client';
import {
  acknowledgeSocIncident,
  assignSocIncident,
  closeSocIncident,
  getSocIncident,
  listSocResponders,
  resolveSocIncident,
  startSocIncidentResponse,
  triageSocIncident,
  type IncidentLifecycleAction,
  type SocIncidentDetailView,
  type SocResponderOptionView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  incidentStatusLabel,
} from '@/lib/incidents/incident-status';
import {
  useIncidentRealtimeInvalidation,
} from '@/lib/realtime/use-incident-realtime';

interface IncidentDetailWorkspaceProps {
  incidentId: string;
  accessTokenForTesting?: string;
  returnContext?: 'queue' | 'map';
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

function actionTitle(
  action: IncidentLifecycleAction,
): string {
  switch (action) {
    case 'ACKNOWLEDGE':
      return 'Acknowledge incident';
    case 'TRIAGE':
      return 'Complete manual triage';
    case 'ASSIGN':
      return 'Assign responder';
    case 'START_RESPONSE':
      return 'Record response start';
    case 'RESOLVE':
      return 'Resolve incident';
    case 'CLOSE':
      return 'Close incident';
  }
}

function actionButtonLabel(
  action: IncidentLifecycleAction,
): string {
  switch (action) {
    case 'ACKNOWLEDGE':
      return 'Acknowledge incident';
    case 'TRIAGE':
      return 'Record triage';
    case 'ASSIGN':
      return 'Assign responder';
    case 'START_RESPONSE':
      return 'Start response';
    case 'RESOLVE':
      return 'Mark resolved';
    case 'CLOSE':
      return 'Close incident';
  }
}

interface ResponderOptionsLoadResult {
  responders: SocResponderOptionView[];
  error: string | null;
}

async function loadResponderOptionsForIncident(
  incident: SocIncidentDetailView,
  accessToken: string,
): Promise<ResponderOptionsLoadResult> {
  if (
    !incident.allowedNextActions.includes(
      'ASSIGN',
    )
  ) {
    return {
      responders: [],
      error: null,
    };
  }

  try {
    return {
      responders:
        await listSocResponders(
          accessToken,
        ),
      error: null,
    };
  } catch {
    return {
      responders: [],
      error:
        'Active responder options could not be loaded. Refresh the incident before assigning.',
    };
  }
}

export function IncidentDetailWorkspace({
  incidentId,
  accessTokenForTesting,
  returnContext = 'queue',
}: IncidentDetailWorkspaceProps) {
  const returnHref =
    returnContext === 'map'
      ? '/soc/map'
      : '/soc';

  const returnLabel =
    returnContext === 'map'
      ? 'Back to operational map'
      : 'Back to queue';

  const unavailableReturnLabel =
    returnContext === 'map'
      ? 'Back to operational map'
      : 'Back to incident queue';

  const [incident, setIncident] =
    useState<
      SocIncidentDetailView | null
    >(null);

  const [responders, setResponders] =
    useState<SocResponderOptionView[]>(
      [],
    );

  const [
    responderLoadError,
    setResponderLoadError,
  ] = useState<string | null>(null);

  const [note, setNote] =
    useState('');

  const [
    selectedResponderUserId,
    setSelectedResponderUserId,
  ] = useState('');

  const [loading, setLoading] =
    useState(true);

  const [pending, setPending] =
    useState(false);

  const [message, setMessage] =
    useState<string | null>(null);

  const [messageKind, setMessageKind] =
    useState<'success' | 'error'>(
      'success',
    );

  async function loadCurrentIncident(
    accessToken: string,
  ): Promise<SocIncidentDetailView> {
    const loaded =
      await getSocIncident(
        incidentId,
        accessToken,
      );

    const responderOptions =
      await loadResponderOptionsForIncident(
        loaded,
        accessToken,
      );

    setIncident(loaded);
    setResponders(
      responderOptions.responders,
    );
    setResponderLoadError(
      responderOptions.error,
    );

    setSelectedResponderUserId(
      (current) =>
        responderOptions.responders.some(
          (responder) =>
            responder.userId ===
            current,
        )
          ? current
          : (
              responderOptions
                .responders[0]
                ?.userId ?? ''
            ),
    );

    return loaded;
  }

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const accessToken =
          await getBrowserAccessToken(
            accessTokenForTesting,
          );

        const loaded =
          await getSocIncident(
            incidentId,
            accessToken,
          );

        const responderOptions =
          await loadResponderOptionsForIncident(
            loaded,
            accessToken,
          );

        if (!active) {
          return;
        }

        setIncident(loaded);
        setResponders(
          responderOptions.responders,
        );
        setResponderLoadError(
          responderOptions.error,
        );
        setSelectedResponderUserId(
          responderOptions
            .responders[0]
            ?.userId ?? '',
        );
      } catch {
        if (active) {
          setMessageKind('error');
          setMessage(
            'The incident detail could not be loaded.',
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
    incidentId,
  ]);

  useIncidentRealtimeInvalidation({
    scope: 'incident',
    incidentId,
    accessTokenForTesting,
    onInvalidate: async () => {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      await loadCurrentIncident(
        accessToken,
      );
    },
  });

  async function refreshIncident() {
    setLoading(true);
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      await loadCurrentIncident(
        accessToken,
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'The incident detail could not be refreshed.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function performNextAction() {
    if (!incident || pending) {
      return;
    }

    const action =
      incident.allowedNextActions[0];

    if (!action) {
      return;
    }

    const trimmedNote =
      note.trim();

    if (
      action !== 'ACKNOWLEDGE' &&
      !trimmedNote
    ) {
      setMessageKind('error');
      setMessage(
        'Enter an operational note before recording this lifecycle action.',
      );
      return;
    }

    if (
      action === 'ASSIGN' &&
      !selectedResponderUserId
    ) {
      setMessageKind('error');
      setMessage(
        'Select an active responder before assigning this incident.',
      );
      return;
    }

    setPending(true);
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      switch (action) {
        case 'ACKNOWLEDGE':
          await acknowledgeSocIncident(
            incidentId,
            accessToken,
          );
          break;

        case 'TRIAGE':
          await triageSocIncident(
            incidentId,
            {
              note: trimmedNote,
            },
            accessToken,
          );
          break;

        case 'ASSIGN':
          await assignSocIncident(
            incidentId,
            {
              responderUserId:
                selectedResponderUserId,
              note: trimmedNote,
            },
            accessToken,
          );
          break;

        case 'START_RESPONSE':
          await startSocIncidentResponse(
            incidentId,
            {
              note: trimmedNote,
            },
            accessToken,
          );
          break;

        case 'RESOLVE':
          await resolveSocIncident(
            incidentId,
            {
              note: trimmedNote,
            },
            accessToken,
          );
          break;

        case 'CLOSE':
          await closeSocIncident(
            incidentId,
            {
              note: trimmedNote,
            },
            accessToken,
          );
          break;
      }

      try {
        await loadCurrentIncident(
          accessToken,
        );
      } catch {
        setNote('');
        setMessageKind('error');
        setMessage(
          'The backend confirmed the lifecycle action, but the updated incident detail could not be loaded. Refresh the incident before taking another action.',
        );
        return;
      }

      setNote('');
      setMessageKind('success');
      setMessage(
        'Incident lifecycle action recorded in the platform.',
      );
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        setMessageKind('error');
        setMessage(
          'The backend rejected this lifecycle action because the incident state or operational data no longer matched. The latest state is being reloaded.',
        );

        try {
          const accessToken =
            await getBrowserAccessToken(
              accessTokenForTesting,
            );

          await loadCurrentIncident(
            accessToken,
          );
        } catch {
          setMessage(
            'The lifecycle action was rejected and the latest incident state could not be reloaded. Refresh before taking another action.',
          );
        }
      } else {
        setMessageKind('error');
        setMessage(
          'The platform did not confirm whether the lifecycle action was recorded. Refresh the incident before retrying the action.',
        );
      }
    } finally {
      setPending(false);
    }
  }

  if (loading && !incident) {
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
            Loading incident
          </strong>
          <p>
            Retrieving the authoritative
            operational record.
          </p>
        </div>
      </div>
    );
  }

  if (!incident) {
    return (
      <section className="soc-incident-detail">
        {message ? (
          <div
            className="sos-message sos-message--error"
            role="alert"
          >
            {message}
          </div>
        ) : null}

        <Link
          href={returnHref}
          className="button button--secondary"
        >
          {unavailableReturnLabel}
        </Link>
      </section>
    );
  }

  const nextAction =
    incident.allowedNextActions[0] ??
    null;

  return (
    <section
      className="soc-incident-detail"
      aria-labelledby="soc-incident-detail-title"
    >
      <div className="soc-incident-detail__toolbar">
        <Link
          href={returnHref}
          className="button button--secondary"
        >
          {returnLabel}
        </Link>

        <button
          type="button"
          className="button button--secondary"
          onClick={() => {
            void refreshIncident();
          }}
          disabled={loading || pending}
        >
          {loading
            ? 'Refreshing…'
            : 'Refresh incident'}
        </button>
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

      <div
        className={`soc-incident-detail__hero soc-incident-detail__hero--${incident.status.toLowerCase()}`}
      >
        <div>
          <span
            className={`incident-status incident-status--${incident.status.toLowerCase()}`}
          >
            {incidentStatusLabel(
              incident.status,
            )}
          </span>

          <h1 id="soc-incident-detail-title">
            SOS incident
          </h1>

          <p>
            Backend-controlled operational
            record and lifecycle timeline.
          </p>
        </div>

        <div className="soc-incident-detail__identity">
          <span>Incident ID</span>
          <strong
            className="soc-incident-detail__identifier"
            title={incident.id}
          >
            {incident.id}
          </strong>
        </div>
      </div>

      <div className="soc-incident-detail__workspace">
        <div className="soc-incident-detail__primary">
          <section
            className="soc-incident-detail__panel soc-incident-detail__panel--facts"
            aria-labelledby="incident-facts-title"
          >
            <h2 id="incident-facts-title">
              Incident facts
            </h2>

            <dl className="incident-facts incident-facts--soc">
              <div>
                <dt>Tourist user ID</dt>
                <dd
                  className="soc-incident-detail__identifier"
                  title={incident.touristUserId}
                >
                  {incident.touristUserId}
                </dd>
              </div>

              <div>
                <dt>Reported at</dt>
                <dd>
                  {formatDateTime(
                    incident.createdAt,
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
                    <dt>Accuracy</dt>
                    <dd>
                      ±
                      {Math.round(
                        incident.location
                          .accuracyM,
                      )}{' '}
                      m
                    </dd>
                  </div>

                  <div>
                    <dt>Location captured</dt>
                    <dd>
                      {formatDateTime(
                        incident.location
                          .capturedAt,
                      )}
                    </dd>
                  </div>
                </>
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

              {incident.assignment ? (
                <>
                  <div>
                    <dt>Responder user ID</dt>
                    <dd
                      className="soc-incident-detail__identifier"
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

                  <div>
                    <dt>Assigned at</dt>
                    <dd>
                      {formatDateTime(
                        incident.assignment
                          .assignedAt,
                      )}
                    </dd>
                  </div>
                </>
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

              {incident.closedAt ? (
                <div>
                  <dt>Closed at</dt>
                  <dd>
                    {formatDateTime(
                      incident.closedAt,
                    )}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section
            className="soc-incident-timeline"
            aria-labelledby="incident-timeline-title"
          >
            <div>
              <span className="app-page__eyebrow">
                Persisted lifecycle history
              </span>

              <h2 id="incident-timeline-title">
                Incident timeline
              </h2>
            </div>

            <ol className="soc-timeline-list">
              {incident.timeline.map(
                (event) => (
                  <li
                    key={event.id}
                    className={`soc-timeline-event soc-timeline-event--${event.newStatus.toLowerCase()}`}
                  >
                    <div className="soc-timeline-event__marker">
                      <span
                        aria-hidden="true"
                      />
                    </div>

                    <div className="soc-timeline-event__body">
                      <div className="soc-timeline-event__heading">
                        <strong>
                          {event.previousStatus
                            ? `${incidentStatusLabel(event.previousStatus)} → ${incidentStatusLabel(event.newStatus)}`
                            : incidentStatusLabel(
                                event.newStatus,
                              )}
                        </strong>

                        <time
                          dateTime={
                            event.createdAt
                          }
                        >
                          {formatDateTime(
                            event.createdAt,
                          )}
                        </time>
                      </div>

                      {event.note ? (
                        <p>{event.note}</p>
                      ) : null}

                      <span className="soc-timeline-event__actor">
                        Actor user ID:{' '}
                        <span
                          className="soc-timeline-event__actor-id"
                          title={event.actorUserId}
                        >
                          {event.actorUserId}
                        </span>
                      </span>
                    </div>
                  </li>
                ),
              )}
            </ol>
          </section>
        </div>

        <section
          className="soc-incident-detail__panel soc-incident-detail__panel--action"
          aria-labelledby="incident-action-title"
        >
          <span className="app-page__eyebrow">
            Backend-permitted next action
          </span>

          {nextAction ? (
            <>
              <h2 id="incident-action-title">
                {actionTitle(
                  nextAction,
                )}
              </h2>

              <p>
                Only the lifecycle action currently
                permitted by the backend is offered
                here.
              </p>

              {nextAction ===
                'ASSIGN' &&
              responderLoadError ? (
                <div
                  className="sos-message sos-message--error"
                  role="alert"
                >
                  {responderLoadError}
                </div>
              ) : null}

              {nextAction ===
              'ASSIGN' ? (
                <label className="form-field">
                  <span>
                    Active responder
                  </span>

                  <select
                    value={
                      selectedResponderUserId
                    }
                    onChange={(event) => {
                      setSelectedResponderUserId(
                        event.target.value,
                      );
                    }}
                    disabled={
                      pending ||
                      responders.length === 0
                    }
                  >
                    {responders.length ===
                    0 ? (
                      <option value="">
                        No active responders available
                      </option>
                    ) : null}

                    {responders.map(
                      (responder) => (
                        <option
                          key={
                            responder.userId
                          }
                          value={
                            responder.userId
                          }
                        >
                          {
                            responder.userId
                          }
                        </option>
                      ),
                    )}
                  </select>
                </label>
              ) : null}

              {nextAction !==
              'ACKNOWLEDGE' ? (
                <label className="form-field">
                  <span>
                    Operational note
                  </span>

                  <textarea
                    value={note}
                    onChange={(event) => {
                      setNote(
                        event.target.value,
                      );
                    }}
                    maxLength={2000}
                    rows={5}
                    disabled={pending}
                    placeholder="Record the operational reason or context for this transition."
                  />
                </label>
              ) : null}

              <button
                type="button"
                className="button soc-incident-action-button"
                onClick={() => {
                  void performNextAction();
                }}
                disabled={
                  pending ||
                  (
                    nextAction ===
                      'ASSIGN' &&
                    responders.length === 0
                  )
                }
              >
                {pending
                  ? 'Recording…'
                  : actionButtonLabel(
                      nextAction,
                    )}
              </button>
            </>
          ) : (
            <>
              <h2 id="incident-action-title">
                Lifecycle complete
              </h2>

              <p>
                This incident is closed and has no
                further primary Stage 8 lifecycle
                transition.
              </p>
            </>
          )}

          <p className="soc-incident-detail__integrity-note">
            Platform status does not prove
            external-agency dispatch, physical
            responder arrival, or that the location
            is safe.
          </p>
        </section>
      </div>
    </section>
  );
}
