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
  createIncidentTextMessage,
  listIncidentMessages,
  type IncidentMessageView,
  type IncidentStatus,
} from '@/lib/api/incidents';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  useIncidentRealtimeInvalidation,
} from '@/lib/realtime/use-incident-realtime';

interface IncidentConversationProps {
  incidentId: string;
  incidentStatus: IncidentStatus;
  viewer: 'TOURIST' | 'SOC';
  mode?: 'conversation' | 'update' | 'operations';
  accessTokenForTesting?: string;
}

interface RetryMessage {
  clientMessageId: string;
  text: string;
}

const MESSAGE_LIMIT = 50;
const MAX_TEXT_LENGTH = 4_000;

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
      timeStyle: 'short',
    },
  ).format(parsed);
}

function senderLabel(
  message: IncidentMessageView,
): string {
  switch (message.senderRole) {
    case 'TOURIST':
      return 'Tourist';

    case 'SOC_OPERATOR':
    case 'SOC_SUPERVISOR':
      return 'Safety operations';

    case 'RESPONDER':
      return 'Responder';
  }
}

function mergeMessages(
  current: IncidentMessageView[],
  incoming: IncidentMessageView[],
): IncidentMessageView[] {
  const byId = new Map<
    string,
    IncidentMessageView
  >();

  for (const message of [
    ...current,
    ...incoming,
  ]) {
    byId.set(message.id, message);
  }

  return [...byId.values()].sort(
    (left, right) => {
      const timeDifference =
        new Date(left.createdAt).getTime() -
        new Date(right.createdAt).getTime();

      if (timeDifference !== 0) {
        return timeDifference;
      }

      return left.id.localeCompare(right.id);
    },
  );
}

export function IncidentConversation({
  incidentId,
  incidentStatus,
  viewer,
  mode = 'conversation',
  accessTokenForTesting,
}: IncidentConversationProps) {
  const retryRef =
    useRef<RetryMessage | null>(null);

  const [messages, setMessages] =
    useState<IncidentMessageView[]>([]);

  const [nextCursor, setNextCursor] =
    useState<string | null>(null);

  const [draft, setDraft] =
    useState('');

  const [loading, setLoading] =
    useState(true);

  const [loadingOlder, setLoadingOlder] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [notice, setNotice] =
    useState<string | null>(null);

  const [noticeKind, setNoticeKind] =
    useState<'error' | 'info'>('info');

  const readOnly =
    incidentStatus === 'CLOSED';

  const isUpdate =
    mode === 'update';

  const isOperations =
    mode === 'operations';

  const isCompact =
    isUpdate || isOperations;

  async function loadLatestMessages() {
    const accessToken =
      await getBrowserAccessToken(
        accessTokenForTesting,
      );

    const history =
      await listIncidentMessages(
        incidentId,
        accessToken,
        {
          limit: MESSAGE_LIMIT,
        },
      );

    setMessages(history.messages);
    setNextCursor(history.nextCursor);
  }

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const accessToken =
          await getBrowserAccessToken(
            accessTokenForTesting,
          );

        const history =
          await listIncidentMessages(
            incidentId,
            accessToken,
            {
              limit: MESSAGE_LIMIT,
            },
          );

        if (!active) {
          return;
        }

        setMessages(history.messages);
        setNextCursor(
          history.nextCursor,
        );
      } catch {
        if (active) {
          setNoticeKind('error');
          setNotice(
            'Conversation history could not be loaded. Retry from this incident.',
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
    scope:
      viewer === 'SOC'
        ? 'soc'
        : 'user',
    incidentId,
    accessTokenForTesting,
    onInvalidate: loadLatestMessages,
  });

  async function loadOlderMessages() {
    if (
      !nextCursor ||
      loadingOlder
    ) {
      return;
    }

    setLoadingOlder(true);
    setNotice(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const history =
        await listIncidentMessages(
          incidentId,
          accessToken,
          {
            before: nextCursor,
            limit: MESSAGE_LIMIT,
          },
        );

      setMessages((current) =>
        mergeMessages(
          history.messages,
          current,
        ),
      );

      setNextCursor(
        history.nextCursor,
      );
    } catch {
      setNoticeKind('error');
      setNotice(
        'Older conversation history could not be loaded.',
      );
    } finally {
      setLoadingOlder(false);
    }
  }

  async function sendMessage() {
    if (sending || readOnly) {
      return;
    }

    const text = draft.trim();

    if (!text) {
      setNoticeKind('error');
      setNotice(
        'Enter a message before sending.',
      );
      return;
    }

    if (
      text.length > MAX_TEXT_LENGTH
    ) {
      setNoticeKind('error');
      setNotice(
        `Messages can contain at most ${MAX_TEXT_LENGTH.toLocaleString()} characters.`,
      );
      return;
    }

    let retry = retryRef.current;

    if (
      !retry ||
      retry.text !== text
    ) {
      retry = {
        clientMessageId:
          crypto.randomUUID(),
        text,
      };

      retryRef.current = retry;
    }

    setSending(true);
    setNotice(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const result =
        await createIncidentTextMessage(
          incidentId,
          {
            clientMessageId:
              retry.clientMessageId,
            type: 'TEXT',
            text,
          },
          accessToken,
        );

      setMessages((current) =>
        mergeMessages(
          current,
          [result.message],
        ),
      );

      setDraft('');
      retryRef.current = null;

      if (isCompact) {
        setNotice(null);
      } else {
        setNoticeKind('info');
        setNotice(
          result.created
            ? 'Message stored in the incident conversation.'
            : 'This message was already stored; the existing record is shown.',
        );
      }
    } catch (error) {
      setNoticeKind('error');

      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        setNotice(
          'This retry identifier conflicts with a different stored message. Edit the draft before retrying.',
        );
      } else if (
        error instanceof ApiRequestError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        setNotice(
          'Your authenticated session cannot access this incident conversation.',
        );
      } else {
        setNotice(
          'The platform did not confirm whether this message was stored. Retry without changing the draft so the same message identifier is reused.',
        );
      }
    } finally {
      setSending(false);
    }
  }

  const participantDescription =
    viewer === 'SOC'
      ? 'Persisted incident-linked messages between the tourist and authorized safety operations users.'
      : 'Persisted incident-linked messages between you and authorized safety operations users.';

  return (
    <section
      id={`incident-conversation-${incidentId}`}
      className={
        mode === 'conversation'
          ? 'incident-conversation'
          : `incident-conversation incident-conversation--${mode}`
      }
      aria-label={
        isUpdate
          ? 'Incident updates'
          : isOperations
            ? 'Incident communication'
            : undefined
      }
      aria-labelledby={
        isCompact
          ? undefined
          : `incident-conversation-title-${incidentId}`
      }
    >
      {mode === 'conversation' ? (
        <div className="incident-conversation__heading">
          <div>
            <span className="app-page__eyebrow">
              Incident communication
            </span>

            <h3
              id={`incident-conversation-title-${incidentId}`}
            >
              Conversation
            </h3>

            <p>
              {participantDescription}
            </p>
          </div>

          <span className="incident-conversation__persistence">
            Stored with incident
          </span>
        </div>
      ) : isOperations ? (
        <div className="incident-conversation__compact-heading">
          <span className="app-page__eyebrow">
            Incident communication
          </span>
        </div>
      ) : null}

      {notice ? (
        <div
          className={`incident-conversation__notice incident-conversation__notice--${noticeKind}`}
          role={
            noticeKind === 'error'
              ? 'alert'
              : 'status'
          }
          aria-live={
            noticeKind === 'error'
              ? 'assertive'
              : 'polite'
          }
        >
          {notice}
        </div>
      ) : null}

      <div className="incident-conversation__history">
        {nextCursor ? (
          <button
            type="button"
            className="button button--secondary incident-conversation__older"
            disabled={loadingOlder}
            onClick={() => {
              void loadOlderMessages();
            }}
          >
            {loadingOlder
              ? 'Loading earlier messages…'
              : 'Load earlier messages'}
          </button>
        ) : null}

        {loading ? (
          <div
            className="incident-conversation__empty"
            role="status"
          >
            Loading conversation…
          </div>
        ) : null}

        {!loading &&
        messages.length === 0 ? (
          <div className="incident-conversation__empty">
            <strong>
              {isUpdate
                ? 'No incident updates yet'
                : 'No messages recorded yet'}
            </strong>
            <p>
              {isUpdate
                ? 'Describe your situation below if Safety Operations needs additional context.'
                : 'Messages added here are persisted against this incident.'}
            </p>
          </div>
        ) : null}

        {messages.length > 0 ? (
          <ol className="incident-conversation__messages">
            {messages.map((message) => {
              const participant =
                message.senderRole ===
                'TOURIST'
                  ? 'tourist'
                  : 'operations';

              const isOwnMessage =
                viewer === 'TOURIST'
                  ? message.senderRole ===
                    'TOURIST'
                  : message.senderRole ===
                      'SOC_OPERATOR' ||
                    message.senderRole ===
                      'SOC_SUPERVISOR';

              const position =
                isOwnMessage
                  ? 'sent'
                  : 'received';

              return (
                <li
                  key={message.id}
                  className={`incident-conversation__message incident-conversation__message--${participant} incident-conversation__message--${position}`}
                >
                  <div className="incident-conversation__message-meta">
                    <strong>
                      {isUpdate &&
                      message.senderRole ===
                        'TOURIST'
                        ? 'You'
                        : senderLabel(message)}
                    </strong>

                    <time
                      dateTime={
                        message.createdAt
                      }
                    >
                      {formatDateTime(
                        message.createdAt,
                      )}
                    </time>
                  </div>

                  {message.type ===
                    'TEXT' &&
                  message.textContent ? (
                    <p>
                      {message.textContent}
                    </p>
                  ) : null}

                  {message.type ===
                  'VOICE' ? (
                    <p className="incident-conversation__unsupported">
                      Voice note metadata is
                      recorded. Authorized playback
                      will be enabled with the Stage
                      10 voice-storage flow.
                    </p>
                  ) : null}

                  {message.type ===
                    'SYSTEM' &&
                  message.textContent ? (
                    <p>
                      {message.textContent}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}
      </div>

      {readOnly ? (
        <div className="incident-conversation__readonly">
          <strong>
            Conversation is read-only
          </strong>
          <p>
            This incident is closed. Its
            conversation history remains available,
            but new messages cannot be added.
          </p>
        </div>
      ) : (
        <div className="incident-conversation__composer">
          <label
            htmlFor={`incident-message-${incidentId}`}
          >
            {isUpdate
              ? 'Describe your situation'
              : 'Message'}
          </label>

          <textarea
            id={`incident-message-${incidentId}`}
            value={draft}
            rows={
              isCompact ? 2 : 4
            }
            maxLength={MAX_TEXT_LENGTH}
            placeholder={
              isUpdate
                ? 'Describe your situation or any important change.'
                : viewer === 'SOC'
                  ? 'Add incident-linked information for the tourist.'
                  : 'Share additional information about this incident.'
            }
            disabled={sending}
            onChange={(event) => {
              const value =
                event.target.value;

              setDraft(value);
              setNotice(null);

              if (
                retryRef.current &&
                value.trim() !==
                  retryRef.current.text
              ) {
                retryRef.current = null;
              }
            }}
          />

          <div className="incident-conversation__composer-footer">
            <span>
              {draft.length.toLocaleString()}
              {' / '}
              {MAX_TEXT_LENGTH.toLocaleString()}
            </span>

            <button
              type="button"
              className="button incident-conversation__send"
              disabled={
                sending ||
                !draft.trim()
              }
              onClick={() => {
                void sendMessage();
              }}
            >
              {sending
                ? 'Sending…'
                : isUpdate
                  ? 'Send update'
                  : 'Send message'}
            </button>
          </div>

          {!isCompact ? (
            <p className="incident-conversation__integrity-note">
              A stored platform message does not
              prove that an external responder,
              emergency contact, or agency received
              or acted on it.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
