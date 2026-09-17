'use client';

import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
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
  dismissIncidentFeedback,
  listMyIncidents,
  submitIncidentFeedback,
  submitSos,
  type IncidentView,
  type SosLocationInput,
} from '@/lib/api/incidents';
import {
  touristIncidentStatusBadgeClass,
  touristIncidentStatusLabel,
  touristResponderStatusLabel,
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

const PINNED_INCIDENT_STORAGE_KEY =
  'tourist-safety:pinned-incident-conversation';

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

  const reloadScrollFrameRef =
    useRef<number | null>(null);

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

  const [
    selectedIncidentId,
    setSelectedIncidentId,
  ] = useState<string | null>(null);

  const [
    pinnedIncidentId,
    setPinnedIncidentId,
  ] = useState<string | null>(null);

  const [
    conversationSelectionLoaded,
    setConversationSelectionLoaded,
  ] = useState(false);

  const [message, setMessage] =
    useState<string | null>(null);

  const [messageKind, setMessageKind] =
    useState<
      'success' | 'error' | 'info'
    >('info');

  const [
    feedbackRating,
    setFeedbackRating,
  ] = useState<number | null>(null);

  const [
    feedbackComment,
    setFeedbackComment,
  ] = useState('');

  const [
    feedbackPending,
    setFeedbackPending,
  ] = useState(false);

  useLayoutEffect(() => {
    const navigation =
      window.performance
        .getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;

    if (
      navigation?.type !== 'reload'
    ) {
      return;
    }

    const previousScrollRestoration =
      window.history.scrollRestoration;

    window.history.scrollRestoration =
      'manual';

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'auto',
    });

    const firstFrame =
      window.requestAnimationFrame(
        () => {
          const secondFrame =
            window.requestAnimationFrame(
              () => {
                window.scrollTo({
                  top: 0,
                  left: 0,
                  behavior: 'auto',
                });

                window.history.scrollRestoration =
                  previousScrollRestoration;
              },
            );

          reloadScrollFrameRef.current =
            secondFrame;
        },
      );

    reloadScrollFrameRef.current =
      firstFrame;

    return () => {
      if (
        reloadScrollFrameRef.current !==
        null
      ) {
        window.cancelAnimationFrame(
          reloadScrollFrameRef.current,
        );
      }

      window.history.scrollRestoration =
        previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    let requestedIncidentId:
      string | null = null;

    let storedPinnedIncidentId:
      string | null = null;

    try {
      const url =
        new URL(
          window.location.href,
        );

      const incidentParameter =
        url.searchParams
          .get('incident')
          ?.trim() ?? '';

      requestedIncidentId =
        incidentParameter ||
        null;

    } catch {
      requestedIncidentId = null;
    }

    try {
      const stored =
        window.localStorage
          .getItem(
            PINNED_INCIDENT_STORAGE_KEY,
          )
          ?.trim() ?? '';

      storedPinnedIncidentId =
        stored || null;
    } catch {
      storedPinnedIncidentId =
        null;
    }

    const frame =
      window.requestAnimationFrame(
        () => {
          /*
           * Consume the one-time query only when its
           * selection is actually committed. React
           * Strict Mode may cancel the first scheduled
           * callback while replaying this effect.
           */
          if (requestedIncidentId) {
            try {
              const currentUrl =
                new URL(
                  window.location.href,
                );

              if (
                currentUrl.searchParams.get(
                  'incident',
                ) ===
                requestedIncidentId
              ) {
                currentUrl.searchParams.delete(
                  'incident',
                );

                /*
                 * The incident query and dashboard anchor
                 * are both one-time navigation state.
                 * The browser has already used the anchor
                 * to reveal the conversation, so do not
                 * preserve it across a later refresh.
                 */
                if (
                  currentUrl.hash ===
                  '#tourist-incident-update'
                ) {
                  currentUrl.hash = '';
                }

                window.history.replaceState(
                  window.history.state,
                  '',
                  `${currentUrl.pathname}${currentUrl.search}`,
                );
              }
            } catch {
              // URL cleanup is non-critical.
            }
          }

          setSelectedIncidentId(
            requestedIncidentId,
          );

          setPinnedIncidentId(
            storedPinnedIncidentId,
          );

          setConversationSelectionLoaded(
            true,
          );
        },
      );

    return () => {
      window.cancelAnimationFrame(
        frame,
      );
    };
  }, []);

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

      /*
       * A completed conversation may have been explicitly
       * selected earlier. Only the latest incident overall may
       * take Dashboard priority when it becomes CLOSED and still
       * needs feedback. Older unanswered feedback remains history
       * until explicitly opened from Emergency activity.
       *
       * Fresh explicit navigation from Emergency activity still
       * works normally; this reconciliation only happens when
       * authoritative incident state changes afterward.
       */
      setSelectedIncidentId(
        (currentIncidentId) => {
          if (!currentIncidentId) {
            return currentIncidentId;
          }

          const currentIncident =
            loaded.find(
              (incident) =>
                incident.id ===
                currentIncidentId,
            );

          if (
            !currentIncident ||
            (
              currentIncident.status !==
                'RESOLVED' &&
              currentIncident.status !==
                'CLOSED'
            )
          ) {
            return currentIncidentId;
          }

          const latestIncident =
            [...loaded]
              .sort(
                (left, right) =>
                  new Date(
                    right.createdAt,
                  ).getTime() -
                  new Date(
                    left.createdAt,
                  ).getTime(),
              )[0] ?? null;

          if (
            !latestIncident ||
            latestIncident.status !==
              'CLOSED' ||
            latestIncident
              .feedbackSubmitted ||
            latestIncident
              .feedbackDismissed ||
            latestIncident.id ===
              currentIncident.id
          ) {
            return currentIncidentId;
          }

          const latestCreatedAt =
            new Date(
              latestIncident.createdAt,
            ).getTime();

          const currentCreatedAt =
            new Date(
              currentIncident.createdAt,
            ).getTime();

          return latestCreatedAt >
            currentCreatedAt
            ? null
            : currentIncidentId;
        },
      );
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

      /*
       * A deliberate SOS is now the incident the tourist
       * is actively working with. It must immediately
       * override any older explicit or pinned selection.
       */
      try {
        window.localStorage.removeItem(
          PINNED_INCIDENT_STORAGE_KEY,
        );
      } catch {
        // Browser storage is optional.
      }

      setPinnedIncidentId(null);
      setSelectedIncidentId(null);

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

  const orderedIncidents =
    [...incidents].sort(
      (left, right) =>
        new Date(
          right.createdAt,
        ).getTime() -
        new Date(
          left.createdAt,
        ).getTime(),
    );

  const newestIncident =
    orderedIncidents[0] ?? null;

  const newestActiveIncident =
    orderedIncidents.find(
      (incident) =>
        incident.status !== 'RESOLVED' &&
        incident.status !== 'CLOSED',
    ) ?? null;

  const explicitlySelectedIncident =
    selectedIncidentId
      ? incidents.find(
          (incident) =>
            incident.id ===
            selectedIncidentId,
        ) ?? null
      : null;

  const pinnedIncident =
    pinnedIncidentId
      ? incidents.find(
          (incident) =>
            incident.id ===
              pinnedIncidentId &&
            incident.status !==
              'RESOLVED' &&
            incident.status !==
              'CLOSED',
        ) ?? null
      : null;

  /*
   * Normal Dashboard priority:
   * 1. Any genuinely active incident.
   * 2. Otherwise the newest incident overall.
   *    - RESOLVED keeps its read-only conversation because
   *      SOC still has the final CLOSE action.
   *    - CLOSED yields to the feedback prompt instead of
   *      allowing an older RESOLVED incident to take over.
   *
   * Explicit history navigation remains separate below.
   */
  const dashboardWorkflowIncident =
    newestActiveIncident ??
    (
      newestIncident?.status === 'RESOLVED'
        ? newestIncident
        : null
    );

  /*
   * A deliberately opened historical conversation still
   * takes precedence over normal Dashboard selection.
   * For a CLOSED incident with pending feedback, however,
   * the feedback prompt owns the card until feedback is
   * submitted (and later, until it is dismissed).
   */
  const explicitClosedFeedbackIncident =
    explicitlySelectedIncident?.status ===
      'CLOSED' &&
    !explicitlySelectedIncident
      .feedbackSubmitted &&
    !explicitlySelectedIncident
      .feedbackDismissed
      ? explicitlySelectedIncident
      : null;

  const selectedIncident =
    explicitClosedFeedbackIncident
      ? null
      : (
          explicitlySelectedIncident ??
          pinnedIncident ??
          dashboardWorkflowIncident
        );

  const feedbackIncident =
    explicitClosedFeedbackIncident ??
    (
      !selectedIncident &&
      newestIncident?.status === 'CLOSED' &&
      !newestIncident.feedbackSubmitted &&
      !newestIncident.feedbackDismissed
        ? newestIncident
        : null
    );

  const selectedIncidentIsCompleted =
    selectedIncident?.status ===
      'RESOLVED' ||
    selectedIncident?.status ===
      'CLOSED';

  const selectedIncidentIsPinned =
    Boolean(
      selectedIncident &&
      !selectedIncidentIsCompleted &&
      pinnedIncidentId ===
        selectedIncident.id,
    );

  async function submitFeedback() {
    if (
      !feedbackIncident ||
      feedbackRating === null ||
      feedbackPending
    ) {
      return;
    }

    setFeedbackPending(true);
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const trimmedComment =
        feedbackComment.trim();

      await submitIncidentFeedback(
        feedbackIncident.id,
        {
          rating: feedbackRating,
          ...(trimmedComment
            ? {
                comment: trimmedComment,
              }
            : {}),
        },
        accessToken,
      );

      setIncidents((current) =>
        current.map((incident) =>
          incident.id ===
          feedbackIncident.id
            ? {
                ...incident,
                feedbackSubmitted: true,
              }
            : incident,
        ),
      );

      setFeedbackRating(null);
      setFeedbackComment('');
      setMessageKind('success');
      setMessage(
        'Thank you. Your feedback was submitted for this incident.',
      );
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        try {
          const loaded =
            await fetchOwnIncidents(
              accessTokenForTesting,
            );

          setIncidents(loaded);
        } catch {
          // Keep the original submission error below.
        }

        setMessageKind('error');
        setMessage(
          'Feedback could not be submitted because the incident state changed or feedback was already recorded.',
        );
      } else if (
        error instanceof ApiRequestError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        setMessageKind('error');
        setMessage(
          'Your authenticated session cannot submit incident feedback right now. Sign in again and retry.',
        );
      } else {
        setMessageKind('error');
        setMessage(
          'The platform did not confirm whether your feedback was submitted. Refresh before retrying.',
        );
      }
    } finally {
      setFeedbackPending(false);
    }
  }

  async function dismissFeedback() {
    if (
      !feedbackIncident ||
      feedbackPending
    ) {
      return;
    }

    setFeedbackPending(true);
    setMessage(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      await dismissIncidentFeedback(
        feedbackIncident.id,
        accessToken,
      );

      setIncidents((current) =>
        current.map((incident) =>
          incident.id ===
          feedbackIncident.id
            ? {
                ...incident,
                feedbackDismissed: true,
              }
            : incident,
        ),
      );

      setFeedbackRating(null);
      setFeedbackComment('');
      const dismissalMessage =
        'Feedback prompt dismissed for this incident.';

      setMessageKind('info');
      setMessage(dismissalMessage);

      window.setTimeout(() => {
        setMessage((currentMessage) =>
          currentMessage === dismissalMessage
            ? null
            : currentMessage,
        );
      }, 3_500);
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        try {
          const loaded =
            await fetchOwnIncidents(
              accessTokenForTesting,
            );

          setIncidents(loaded);
        } catch {
          // Keep the original dismissal error below.
        }

        setMessageKind('error');
        setMessage(
          'The feedback prompt could not be dismissed because the incident feedback state changed.',
        );
      } else if (
        error instanceof ApiRequestError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        setMessageKind('error');
        setMessage(
          'Your authenticated session cannot dismiss incident feedback right now. Sign in again and retry.',
        );
      } else {
        setMessageKind('error');
        setMessage(
          'The platform did not confirm whether the feedback prompt was dismissed. Refresh before retrying.',
        );
      }
    } finally {
      setFeedbackPending(false);
    }
  }

  function toggleConversationPin() {
    if (
      !selectedIncident ||
      selectedIncidentIsCompleted
    ) {
      return;
    }

    if (selectedIncidentIsPinned) {
      try {
        window.localStorage.removeItem(
          PINNED_INCIDENT_STORAGE_KEY,
        );

        setPinnedIncidentId(null);
      } catch {
        setMessageKind('error');
        setMessage(
          'This browser could not remove the conversation pin.',
        );
      }

      return;
    }

    try {
      window.localStorage.setItem(
        PINNED_INCIDENT_STORAGE_KEY,
        selectedIncident.id,
      );

      setPinnedIncidentId(
        selectedIncident.id,
      );
    } catch {
      setMessageKind('error');
      setMessage(
        'This browser could not save the conversation pin.',
      );
    }
  }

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

        {!incidentsLoaded ||
        !conversationSelectionLoaded ? (
          <section
            id="tourist-incident-update"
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
        ) : selectedIncident ? (
          <section
            id="tourist-incident-update"
            className="tourist-incident-update"
            aria-labelledby="tourist-incident-update-title"
          >
            <header className="tourist-incident-update__heading">
              <span
                id="tourist-incident-update-title"
                className="app-page__eyebrow"
              >
                {selectedIncident.status ===
                  'RESOLVED' ||
                selectedIncident.status ===
                  'CLOSED'
                  ? 'Completed incident'
                  : 'Active incident'}
              </span>

              <div className="tourist-incident-update__heading-actions">
                <button
                  type="button"
                  className={`tourist-incident-update__pin${
                    selectedIncidentIsPinned
                      ? ' tourist-incident-update__pin--active'
                      : ''
                  }`}
                  aria-label={
                    selectedIncidentIsCompleted
                      ? 'Pin unavailable for completed incident'
                      : selectedIncidentIsPinned
                        ? 'Unpin conversation'
                        : 'Pin conversation'
                  }
                  aria-pressed={
                    selectedIncidentIsPinned
                  }
                  disabled={
                    selectedIncidentIsCompleted
                  }
                  title={
                    selectedIncidentIsCompleted
                      ? 'Completed conversations cannot be pinned.'
                      : selectedIncidentIsPinned
                        ? 'Stop keeping this conversation selected after refresh'
                        : 'Keep this conversation selected after refresh'
                  }
                  onClick={
                    toggleConversationPin
                  }
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M8.8 3h6.4l-.7 5 3.1 3.2v1.3H13v6.8l-1 1.2-1-1.2v-6.8H6.4v-1.3L9.5 8l-.7-5Z" />
                  </svg>
                </button>

                <span
                  className={`incident-status ${touristIncidentStatusBadgeClass(
                    selectedIncident.status,
                  )}`}
                >
                  {touristIncidentStatusLabel(
                    selectedIncident.status,
                  )}
                </span>
              </div>
            </header>

            <div className="tourist-incident-update__meta">
              <p className="tourist-incident-update__reference">
                Incident ref{' '}
                <span title={selectedIncident.id}>
                  {selectedIncident.id.slice(0, 8)}
                </span>
              </p>

              {selectedIncident.responderStatus ? (
                <p className="tourist-incident-update__reference">
                  Responder status:{' '}
                  <strong>
                    {touristResponderStatusLabel(
                      selectedIncident.responderStatus,
                    )}
                  </strong>
                </p>
              ) : null}
            </div>

            <IncidentConversation
              key={selectedIncident.id}
              incidentId={selectedIncident.id}
              incidentStatus={
                selectedIncident.status
              }
              viewer="TOURIST"
              mode="update"
              accessTokenForTesting={
                accessTokenForTesting
              }
            />

          </section>
        ) : feedbackIncident ? (
          <section
            id="tourist-incident-update"
            className="tourist-incident-update tourist-incident-feedback"
            aria-labelledby="tourist-feedback-title"
          >
            <header className="tourist-incident-update__heading">
              <span
                id="tourist-feedback-title"
                className="app-page__eyebrow"
              >
                Completed incident
              </span>

              <span
                className={`incident-status ${touristIncidentStatusBadgeClass(
                  feedbackIncident.status,
                )}`}
              >
                {touristIncidentStatusLabel(
                  feedbackIncident.status,
                )}
              </span>
            </header>

            <div className="tourist-incident-update__meta">
              <p className="tourist-incident-update__reference">
                Incident ref{' '}
                <span title={feedbackIncident.id}>
                  {feedbackIncident.id.slice(0, 8)}
                </span>
              </p>

              {feedbackIncident.responderStatus ? (
                <p className="tourist-incident-update__reference">
                  Responder status:{' '}
                  <strong>
                    {touristResponderStatusLabel(
                      feedbackIncident.responderStatus,
                    )}
                  </strong>
                </p>
              ) : null}
            </div>

            <form
              className="tourist-incident-feedback__form"
              onSubmit={(event) => {
                event.preventDefault();
                void submitFeedback();
              }}
            >
              <div className="tourist-incident-feedback__intro">
                <strong>
                  How was the incident response?
                </strong>

                <p>
                  Your feedback helps the safety team review
                  the completed response.
                </p>
              </div>

              <fieldset className="tourist-incident-feedback__rating">
                <legend>
                  Rating
                </legend>

                <div className="tourist-incident-feedback__stars">
                  {[1, 2, 3, 4, 5].map(
                    (rating) => (
                      <button
                        key={rating}
                        type="button"
                        className={`tourist-incident-feedback__star${
                          rating <=
                          (feedbackRating ?? 0)
                            ? ' tourist-incident-feedback__star--selected'
                            : ''
                        }`}
                        aria-label={`${rating} out of 5`}
                        aria-pressed={
                          feedbackRating === rating
                        }
                        onClick={() => {
                          setFeedbackRating(
                            rating,
                          );
                        }}
                        disabled={feedbackPending}
                      >
                        ★
                      </button>
                    ),
                  )}
                </div>

                <span className="tourist-incident-feedback__rating-text">
                  {feedbackRating
                    ? `${feedbackRating} / 5 selected`
                    : 'Select a rating from 1 to 5'}
                </span>
              </fieldset>

              <label className="tourist-incident-feedback__comment">
                <span>
                  Additional comments
                  <small>Optional</small>
                </span>

                <textarea
                  value={feedbackComment}
                  onChange={(event) => {
                    setFeedbackComment(
                      event.target.value,
                    );
                  }}
                  maxLength={2000}
                  rows={5}
                  disabled={feedbackPending}
                  placeholder="Share anything that would help the safety team review this response."
                />
              </label>

              <div className="tourist-incident-feedback__actions">
                <button
                  type="submit"
                  className="soc-incident-action-button tourist-incident-feedback__submit"
                  disabled={
                    feedbackPending ||
                    feedbackRating === null
                  }
                >
                  {feedbackPending
                    ? 'Working…'
                    : 'Submit feedback'}
                </button>

                <button
                  type="button"
                  className="tourist-incident-feedback__dismiss"
                  onClick={() => {
                    void dismissFeedback();
                  }}
                  disabled={feedbackPending}
                >
                  {feedbackPending
                    ? 'Working…'
                    : 'Dismiss'}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section
            id="tourist-incident-update"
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
