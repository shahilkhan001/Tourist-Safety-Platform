'use client';

import Link from 'next/link';
import {
  IncidentConversation,
} from '@/components/incidents/incident-conversation';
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
  reassignSocIncident,
  resolveSocIncident,
  startSocIncidentResponse,
  triageSocIncident,
  updateSocIncidentPriorityOverride,
  type IncidentLifecycleAction,
  type IncidentPriority,
  type SocIncidentDetailView,
  type SocResponderOptionView,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  INCIDENT_PRIORITY_OPTIONS,
  incidentPriorityEventLabel,
  incidentPriorityLabel,
  incidentPrioritySignalText,
  incidentPriorityTriggerLabel,
} from '@/lib/incidents/incident-priority';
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

function responderOptionLabel(
  responder: SocResponderOptionView,
): string {
  const identity =
    responder.displayName ??
    responder.userId;

  const team =
    responder.teamLabel
      ? ` · ${responder.teamLabel}`
      : '';

  const state =
    responder.operationalState
      .toLowerCase()
      .replaceAll('_', ' ');

  return `${identity}${team} — ${state}`;
}

function responderIdentityLabel(
  responder:
    | SocResponderOptionView
    | undefined,
  responderUserId: string,
): string {
  if (!responder) {
    return responderUserId;
  }

  if (
    responder.displayName &&
    responder.teamLabel
  ) {
    return `${responder.displayName} · ${responder.teamLabel}`;
  }

  return (
    responder.displayName ??
    responder.teamLabel ??
    responderUserId
  );
}

function selectableResponderOptions(
  incident: SocIncidentDetailView,
  responders: SocResponderOptionView[],
): SocResponderOptionView[] {
  return responders.filter(
    (responder) =>
      responder.assignable &&
      responder.userId !==
        incident.assignment
          ?.responderUserId,
  );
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
  const needsResponderOptions =
    incident.allowedNextActions.includes(
      'ASSIGN',
    ) ||
    incident.assignmentHistory.length > 0 ||
    (
      incident.assignment !== null &&
      (
        incident.status === 'ASSIGNED' ||
        incident.status ===
          'RESPONDING'
      )
    );

  if (!needsResponderOptions) {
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
        'Responder options could not be loaded. Refresh the incident before changing responder assignment.',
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
    reassignmentNote,
    setReassignmentNote,
  ] = useState('');

  const [
    selectedPriority,
    setSelectedPriority,
  ] = useState<IncidentPriority>(
    'UNKNOWN',
  );

  const [
    priorityReason,
    setPriorityReason,
  ] = useState('');

  const [
    priorityPending,
    setPriorityPending,
  ] = useState(false);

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

  useEffect(() => {
    if (
      !message ||
      (
        messageKind === 'error' &&
        !incident
      )
    ) {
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
    incident,
    message,
    messageKind,
  ]);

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
    setSelectedPriority(
      loaded.priority.override
        ?.priority ??
        loaded.priority
          .effectivePriority,
    );
    setResponders(
      responderOptions.responders,
    );
    setResponderLoadError(
      responderOptions.error,
    );

    const selectableResponders =
      selectableResponderOptions(
        loaded,
        responderOptions.responders,
      );

    setSelectedResponderUserId(
      (current) =>
        selectableResponders.some(
          (responder) =>
            responder.userId ===
            current,
        )
          ? current
          : (
              selectableResponders[0]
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
        setSelectedPriority(
          loaded.priority.override
            ?.priority ??
            loaded.priority
              .effectivePriority,
        );
        setResponders(
          responderOptions.responders,
        );
        setResponderLoadError(
          responderOptions.error,
        );
        setSelectedResponderUserId(
          selectableResponderOptions(
            loaded,
            responderOptions.responders,
          )[0]?.userId ?? '',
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

  async function updatePriorityOverride(
    clearOverride: boolean,
  ) {
    if (
      !incident ||
      pending ||
      priorityPending
    ) {
      return;
    }

    const trimmedReason =
      priorityReason.trim();

    if (!trimmedReason) {
      setMessageKind('error');
      setMessage(
        clearOverride
          ? 'Enter a reason before clearing the priority override.'
          : 'Enter a reason before applying a priority override.',
      );
      return;
    }

    setPriorityPending(true);
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const result =
        await updateSocIncidentPriorityOverride(
          incidentId,
          {
            priority:
              clearOverride
                ? null
                : selectedPriority,
            reason: trimmedReason,
          },
          accessToken,
        );

      try {
        await loadCurrentIncident(
          accessToken,
        );
      } catch {
        setPriorityReason('');
        setMessageKind('error');
        setMessage(
          'The backend confirmed the priority action, but the updated incident detail could not be loaded. Refresh the incident before changing priority again.',
        );
        return;
      }

      setPriorityReason('');
      setMessageKind('success');
      setMessage(
        result.changed
          ? clearOverride
            ? 'Priority override cleared. The deterministic computed priority is effective again.'
            : 'Priority override recorded with an auditable reason.'
          : clearOverride
            ? 'No active priority override needed to be cleared.'
            : 'This exact priority override was already recorded.',
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'The platform did not confirm whether the priority action was recorded. Refresh the incident before retrying.',
      );
    } finally {
      setPriorityPending(false);
    }
  }

  async function performReassignment() {
    if (
      !incident ||
      !incident.assignment ||
      pending ||
      priorityPending
    ) {
      return;
    }

    if (
      incident.status !== 'ASSIGNED' &&
      incident.status !== 'RESPONDING'
    ) {
      return;
    }

    const trimmedNote =
      reassignmentNote.trim();

    if (!selectedResponderUserId) {
      setMessageKind('error');
      setMessage(
        'Select an available replacement responder.',
      );
      return;
    }

    if (!trimmedNote) {
      setMessageKind('error');
      setMessage(
        'Enter an operational reason for the reassignment.',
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

      const result =
        await reassignSocIncident(
          incidentId,
          {
            expectedResponderUserId:
              incident.assignment
                .responderUserId,
            responderUserId:
              selectedResponderUserId,
            note: trimmedNote,
          },
          accessToken,
        );

      try {
        await loadCurrentIncident(
          accessToken,
        );
      } catch {
        setReassignmentNote('');
        setMessageKind('error');
        setMessage(
          'The backend confirmed the responder reassignment, but the updated incident detail could not be loaded. Refresh before taking another action.',
        );
        return;
      }

      setReassignmentNote('');
      setMessageKind('success');
      setMessage(
        result.changed
          ? 'Responder reassignment recorded in the platform.'
          : 'This exact responder reassignment was already recorded.',
      );
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        setMessageKind('error');
        setMessage(
          'The responder assignment changed before this request was recorded. The latest incident state is being reloaded.',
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
            'The reassignment was rejected and the latest incident state could not be reloaded. Refresh before retrying.',
          );
        }
      } else {
        setMessageKind('error');
        setMessage(
          'The platform did not confirm whether the responder reassignment was recorded. Refresh the incident before retrying.',
        );
      }
    } finally {
      setPending(false);
    }
  }

  async function performNextAction() {
    if (
      !incident ||
      pending ||
      priorityPending
    ) {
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
          onClick={(event) => {
            if (
              returnContext === 'queue' &&
              window.history.length > 1
            ) {
              event.preventDefault();
              window.history.back();
            }
          }}
        >
          {unavailableReturnLabel}
        </Link>
      </section>
    );
  }

  const nextAction =
    incident.allowedNextActions[0] ??
    null;

  const selectableResponders =
    selectableResponderOptions(
      incident,
      responders,
    );

  const currentResponder =
    incident.assignment
      ? responders.find(
          (responder) =>
            responder.userId ===
            incident.assignment
              ?.responderUserId,
        )
      : undefined;

  const canReassign =
    incident.assignment !== null &&
    (
      incident.status === 'ASSIGNED' ||
      incident.status ===
        'RESPONDING'
    );

  return (
    <section
      className="soc-incident-detail"
      aria-labelledby="soc-incident-detail-title"
    >
      <div className="soc-incident-detail__toolbar">
        <Link
          href={returnHref}
          className="button button--secondary"
          onClick={(event) => {
            if (
              returnContext === 'queue' &&
              window.history.length > 1
            ) {
              event.preventDefault();
              window.history.back();
            }
          }}
        >
          {returnLabel}
        </Link>

        <button
          type="button"
          className="button button--secondary"
          onClick={() => {
            void refreshIncident();
          }}
          disabled={
            loading ||
            pending ||
            priorityPending
          }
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
            Operational incident record, communication, and response history.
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

              {incident.assignment ? (
                <>
                  <div>
                    <dt>Assigned responder</dt>
                    <dd
                      title={
                        incident.assignment
                          .responderUserId
                      }
                    >
                      {responderIdentityLabel(
                        currentResponder,
                        incident.assignment
                          .responderUserId,
                      )}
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
            className="soc-incident-priority-panel"
            aria-labelledby="incident-priority-title"
          >
            <div className="soc-incident-priority-panel__heading">
              <div>
                <span className="app-page__eyebrow">
                  Deterministic triage engine
                </span>

                <h2 id="incident-priority-title">
                  Incident priority
                </h2>
              </div>

              <div className="soc-incident-priority-panel__badges">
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
            </div>

            <dl className="soc-priority-summary">
              <div>
                <dt>Computed priority</dt>
                <dd>
                  {incidentPriorityLabel(
                    incident.priority
                      .computedPriority,
                  )}
                </dd>
              </div>

              <div>
                <dt>Ruleset</dt>
                <dd>
                  {incident.priority
                    .rulesetVersion ??
                    'No automatic evaluation'}
                </dd>
              </div>

              <div>
                <dt>Last evaluated</dt>
                <dd>
                  {incident.priority
                    .evaluatedAt
                    ? formatDateTime(
                        incident.priority
                          .evaluatedAt,
                      )
                    : 'Not available'}
                </dd>
              </div>
            </dl>

            <div className="soc-priority-evidence">
              <section>
                <h3>Priority reasons</h3>

                {incident.priority.reasons
                  .length > 0 ? (
                  <ul>
                    {incident.priority.reasons.map(
                      (reason, index) => (
                        <li
                          key={`${reason.code}-${reason.riskZoneId ?? 'none'}-${index}`}
                        >
                          <strong>
                            {reason.message}
                          </strong>

                          {reason.riskZoneName ? (
                            <span>
                              Risk zone:{' '}
                              {reason.riskZoneName}
                              {reason.riskZoneSeverity
                                ? ` · ${reason.riskZoneSeverity}`
                                : ''}
                            </span>
                          ) : null}
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <p>
                    No automatic reason recorded.
                  </p>
                )}
              </section>

              <section>
                <h3>Review signals</h3>

                {incident.priority.signals
                  .length > 0 ? (
                  <ul>
                    {incident.priority.signals.map(
                      (signal, index) => (
                        <li
                          key={
                            typeof signal.code ===
                            'string'
                              ? `${signal.code}-${index}`
                              : `signal-${index}`
                          }
                        >
                          {incidentPrioritySignalText(
                            signal,
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <p>
                    No review signals recorded.
                  </p>
                )}

                <small>
                  Advisory only — signals never suppress
                  or downgrade an SOS incident.
                </small>
              </section>
            </div>

            <section
              className="soc-priority-override"
              aria-labelledby="priority-override-title"
            >
              <div className="soc-priority-override__heading">
                <div>
                  <h3 id="priority-override-title">
                    Operator override
                  </h3>

                </div>

                {incident.priority.override ? (
                  <div className="soc-priority-override__current">
                    <strong>
                      Active:{' '}
                      {incidentPriorityLabel(
                        incident.priority
                          .override.priority,
                      )}
                    </strong>
                    <span>
                      {incident.priority
                        .override.reason}
                    </span>
                    <small>
                      By{' '}
                      {incident.priority
                        .override
                        .overriddenByUserId}
                      {' · '}
                      {formatDateTime(
                        incident.priority
                          .override
                          .overriddenAt,
                      )}
                    </small>
                  </div>
                ) : (
                  <span className="soc-priority-override__none">
                    No operator override is active.
                  </span>
                )}
              </div>

              <div className="soc-priority-override__controls">
                <label className="form-field">
                  <span>Priority override</span>

                  <select
                    aria-label="Priority override"
                    value={selectedPriority}
                    onChange={(event) => {
                      setSelectedPriority(
                        event.target
                          .value as IncidentPriority,
                      );
                    }}
                    disabled={
                      pending ||
                      priorityPending
                    }
                  >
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

                <label className="form-field soc-priority-override__reason">
                  <span>
                    Override action reason
                  </span>

                  <textarea
                    aria-label="Override action reason"
                    value={priorityReason}
                    onChange={(event) => {
                      setPriorityReason(
                        event.target.value,
                      );
                    }}
                    maxLength={2000}
                    rows={2}
                    disabled={
                      pending ||
                      priorityPending
                    }
                    placeholder="Required for applying or clearing this override."
                  />
                </label>
              </div>

              <div className="soc-priority-override__actions">
                <button
                  type="button"
                  aria-label="Apply priority override"
                  className="button soc-priority-override__apply"
                  onClick={() => {
                    void updatePriorityOverride(
                      false,
                    );
                  }}
                  disabled={
                    !priorityReason.trim() ||
                    pending ||
                    priorityPending
                  }
                >
                  {priorityPending
                    ? 'Recording…'
                    : 'Apply override'}
                </button>

                <button
                  type="button"
                  aria-label="Clear priority override"
                  className="button soc-priority-override__clear"
                  onClick={() => {
                    void updatePriorityOverride(
                      true,
                    );
                  }}
                  disabled={
                    !incident.priority.override ||
                    pending ||
                    priorityPending
                  }
                >
                  {priorityPending
                    ? 'Recording…'
                    : 'Clear override'}
                </button>
              </div>
            </section>

            <section className="soc-priority-history">
              <h3>Priority decision history</h3>

              {incident.priorityHistory.length >
              0 ? (
                <ol className="soc-priority-history__list">
                  {[...incident.priorityHistory]
                    .reverse()
                    .map(
                    (event) => (
                      <li key={event.id}>
                        <div className="soc-priority-history__heading">
                          <strong>
                            {incidentPriorityEventLabel(
                              event.eventType,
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

                        <span>
                          {incidentPriorityTriggerLabel(
                            event.trigger,
                          )}
                          {' · '}
                          computed{' '}
                          {incidentPriorityLabel(
                            event.computedPriority,
                          )}
                          {' · '}
                          effective{' '}
                          {incidentPriorityLabel(
                            event.effectivePriority,
                          )}
                        </span>

                        {event.actionReason ? (
                          <p>
                            {event.actionReason}
                          </p>
                        ) : null}

                        {event.actorUserId ? (
                          <small>
                            Actor user ID:{' '}
                            {event.actorUserId}
                          </small>
                        ) : (
                          <small>
                            Automatic platform decision
                          </small>
                        )}
                      </li>
                    ),
                  )}
                </ol>
              ) : (
                <p>
                  No priority decision events have been
                  recorded yet.
                </p>
              )}
            </section>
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

            {incident.assignmentHistory.length > 0 ? (
              <section
                className="soc-assignment-history"
                aria-labelledby="responder-assignment-history-title"
              >
                <div className="soc-assignment-history__heading">
                  <div>
                    <span className="app-page__eyebrow">
                      Responder operations
                    </span>
                    <h3 id="responder-assignment-history-title">
                      Assignment history
                    </h3>
                  </div>

                  <span className="soc-assignment-history__count">
                    {incident.assignmentHistory.length}{' '}
                    {incident.assignmentHistory.length === 1
                      ? 'assignment'
                      : 'assignments'}
                  </span>
                </div>

                <ol className="soc-assignment-history__list">
                  {[...incident.assignmentHistory].reverse().map(
                    (assignment) => {
                      const responder =
                        responders.find(
                          (candidate) =>
                            candidate.userId ===
                            assignment.responderUserId,
                        );

                      return (
                        <li
                          key={assignment.id}
                          className="soc-assignment-history__item"
                        >
                          <div className="soc-assignment-history__item-heading">
                            <strong>
                              {responderIdentityLabel(
                                responder,
                                assignment.responderUserId,
                              )}
                            </strong>

                            <span
                              className={`soc-assignment-history__state soc-assignment-history__state--${assignment.state.toLowerCase()}`}
                            >
                              {assignment.state
                                .toLowerCase()
                                .replaceAll(
                                  '_',
                                  ' ',
                                )}
                            </span>
                          </div>

                          <div className="soc-assignment-history__milestones">
                            <p>
                              <span>Assigned</span>
                              <time
                                dateTime={
                                  assignment.assignedAt
                                }
                              >
                                {formatDateTime(
                                  assignment.assignedAt,
                                )}
                              </time>
                            </p>

                            {assignment.respondingAt ? (
                              <p>
                                <span>
                                  Response started
                                </span>
                                <time
                                  dateTime={
                                    assignment.respondingAt
                                  }
                                >
                                  {formatDateTime(
                                    assignment.respondingAt,
                                  )}
                                </time>
                              </p>
                            ) : null}

                            {assignment.reassignedAt ? (
                              <p>
                                <span>Reassigned</span>
                                <time
                                  dateTime={
                                    assignment.reassignedAt
                                  }
                                >
                                  {formatDateTime(
                                    assignment.reassignedAt,
                                  )}
                                </time>
                              </p>
                            ) : null}

                            {assignment.completedAt ? (
                              <p>
                                <span>Completed</span>
                                <time
                                  dateTime={
                                    assignment.completedAt
                                  }
                                >
                                  {formatDateTime(
                                    assignment.completedAt,
                                  )}
                                </time>
                              </p>
                            ) : null}
                          </div>

                          {assignment.reassignmentNote ??
                          assignment.completionNote ??
                          assignment.respondingNote ??
                          assignment.assignmentNote ? (
                            <p className="soc-assignment-history__note">
                              {assignment.reassignmentNote ??
                                assignment.completionNote ??
                                assignment.respondingNote ??
                                assignment.assignmentNote}
                            </p>
                          ) : null}
                        </li>
                      );
                    },
                  )}
                </ol>
              </section>
            ) : null}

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

        <div
          className={`soc-incident-detail__rail${
            canReassign
              ? ' soc-incident-detail__rail--with-reassignment'
              : ''
          }`}
        >
          <section
            className="soc-incident-detail__panel soc-incident-detail__panel--action"
            aria-labelledby="incident-action-title"
          >
          <span className="app-page__eyebrow">
            Next action
          </span>

          {nextAction ? (
            <>
              <h2 id="incident-action-title">
                {actionTitle(
                  nextAction,
                )}
              </h2>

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
                      selectableResponders.length ===
                        0
                    }
                  >
                    {selectableResponders.length ===
                    0 ? (
                      <option value="">
                        No available responders
                      </option>
                    ) : null}

                    {selectableResponders.map(
                      (responder) => (
                        <option
                          key={
                            responder.userId
                          }
                          value={
                            responder.userId
                          }
                        >
                          {responderOptionLabel(
                            responder,
                          )}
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
                    selectableResponders.length ===
                      0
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

              <div className="soc-incident-feedback">
                <span className="soc-incident-feedback__label">
                  Tourist feedback
                </span>

                {incident.feedback ? (
                  <>
                    <div className="soc-incident-feedback__rating">
                      <strong>
                        {incident.feedback.rating} / 5
                      </strong>

                      <span aria-hidden="true">
                        {'★'.repeat(
                          incident.feedback.rating,
                        )}
                        {'☆'.repeat(
                          5 -
                            incident.feedback.rating,
                        )}
                      </span>
                    </div>

                    <p className="soc-incident-feedback__comment">
                      {incident.feedback.comment ??
                        'No written comment was provided.'}
                    </p>

                    <time
                      className="soc-incident-feedback__time"
                      dateTime={
                        incident.feedback.createdAt
                      }
                    >
                      Submitted{' '}
                      {formatDateTime(
                        incident.feedback.createdAt,
                      )}
                    </time>
                  </>
                ) : (
                  <p className="soc-incident-feedback__empty">
                    No Tourist feedback has been
                    submitted yet.
                  </p>
                )}
              </div>
            </>
          )}

          </section>

          {canReassign ? (
            <section
              className="soc-incident-detail__panel soc-incident-detail__panel--reassignment"
              aria-labelledby="incident-reassignment-title"
            >
              <span className="app-page__eyebrow">
                Responder assignment
              </span>

              <h2 id="incident-reassignment-title">
                Reassign responder
              </h2>

              <p>
                Change the responder without changing
                the incident lifecycle state.
              </p>

              {responderLoadError ? (
                <div
                  className="sos-message sos-message--error"
                  role="alert"
                >
                  {responderLoadError}
                </div>
              ) : null}

              <label className="form-field">
                <span>Replacement responder</span>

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
                    selectableResponders.length ===
                      0
                  }
                >
                  {selectableResponders.length ===
                  0 ? (
                    <option value="">
                      No available replacement responder
                    </option>
                  ) : null}

                  {selectableResponders.map(
                    (responder) => (
                      <option
                        key={responder.userId}
                        value={responder.userId}
                      >
                        {responderOptionLabel(
                          responder,
                        )}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label className="form-field">
                <span>Reassignment reason</span>

                <textarea
                  value={reassignmentNote}
                  onChange={(event) => {
                    setReassignmentNote(
                      event.target.value,
                    );
                  }}
                  maxLength={2000}
                  rows={4}
                  disabled={pending}
                  placeholder="Record why responder responsibility is changing."
                />
              </label>

              <button
                type="button"
                className="soc-incident-action-button"
                onClick={() => {
                  void performReassignment();
                }}
                disabled={
                  pending ||
                  !selectedResponderUserId ||
                  !reassignmentNote.trim() ||
                  selectableResponders.length ===
                    0
                }
              >
                {pending
                  ? 'Recording…'
                  : 'Reassign responder'}
              </button>
            </section>
          ) : null}

          <IncidentConversation
            key={incidentId}
            incidentId={incidentId}
            incidentStatus={incident.status}
            viewer="SOC"
            mode="operations"
            accessTokenForTesting={
              accessTokenForTesting
            }
          />
        </div>
      </div>

    </section>
  );
}
