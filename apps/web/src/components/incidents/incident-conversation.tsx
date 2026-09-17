'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  ApiRequestError,
} from '@/lib/api/client';
import {
  createIncidentTextMessage,
  createIncidentVoiceMessage,
  createIncidentVoicePlayback,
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

interface VoiceDraft {
  blob: Blob;
  clientMessageId: string;
  durationSeconds: number;
  filename: string;
}

const MESSAGE_LIMIT = 50;
const MAX_TEXT_LENGTH = 4_000;
const MAX_VOICE_BYTES =
  5 * 1024 * 1024;
const MAX_VOICE_SECONDS = 60;

const VOICE_MIME_CANDIDATES = [
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
  'audio/webm;codecs=opus',
  'audio/webm',
] as const;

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

function formatRecordingClock(
  seconds: number,
): string {
  const safeSeconds =
    Math.max(
      0,
      Math.min(
        MAX_VOICE_SECONDS,
        Math.floor(seconds),
      ),
    );

  const minutes =
    Math.floor(safeSeconds / 60);

  const remaining =
    safeSeconds % 60;

  return `${minutes}:${remaining
    .toString()
    .padStart(2, '0')}`;
}

function formatVoiceDuration(
  durationMs: number | null | undefined,
): string {
  if (
    typeof durationMs !== 'number' ||
    !Number.isFinite(durationMs) ||
    durationMs <= 0
  ) {
    return 'Voice note';
  }

  return formatRecordingClock(
    Math.max(
      1,
      Math.round(durationMs / 1000),
    ),
  );
}

function selectVoiceMimeType():
  string | null {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !==
      'function'
  ) {
    return null;
  }

  for (
    const mimeType
    of VOICE_MIME_CANDIDATES
  ) {
    if (
      MediaRecorder.isTypeSupported(
        mimeType,
      )
    ) {
      return mimeType;
    }
  }

  return null;
}

function voiceFilename(
  mimeType: string,
): string {
  const normalized =
    mimeType
      .split(';', 1)[0]
      ?.trim()
      .toLowerCase();

  switch (normalized) {
    case 'audio/ogg':
      return 'voice-note.ogg';

    case 'audio/mp4':
      return 'voice-note.m4a';

    case 'audio/webm':
    default:
      return 'voice-note.webm';
  }
}

function stopMediaStream(
  stream: MediaStream | null,
) {
  stream
    ?.getTracks()
    .forEach((track) => {
      track.stop();
    });
}

function clearAudioSource(
  audio: HTMLAudioElement,
) {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

function clearVoicePlaybackSource(
  audio: HTMLAudioElement,
) {
  const source =
    audio.getAttribute('src') ?? '';

  clearAudioSource(audio);

  if (source.startsWith('blob:')) {
    URL.revokeObjectURL(source);
  }
}

const VOICE_WAVEFORM_BAR_COUNT = 28;

type ConversationIconName =
  | 'mic'
  | 'send'
  | 'play'
  | 'pause'
  | 'trash';

function ConversationIcon({
  name,
}: {
  name: ConversationIconName;
}) {
  return (
    <svg
      className="incident-conversation__icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'mic' ? (
        <>
          <rect
            x="9"
            y="2.5"
            width="6"
            height="12"
            rx="3"
          />
          <path d="M5.5 10.5v1.5a6.5 6.5 0 0 0 13 0v-1.5" />
          <path d="M12 18.5v3" />
          <path d="M9 21.5h6" />
        </>
      ) : name === 'send' ? (
        <>
          <path d="M21 3 10.7 13.3" />
          <path d="m21 3-6.4 18-3.9-7.7L3 9.4Z" />
        </>
      ) : name === 'play' ? (
        <path d="m9 6 9 6-9 6Z" />
      ) : name === 'pause' ? (
        <>
          <path d="M8 6v12" />
          <path d="M16 6v12" />
        </>
      ) : (
        <>
          <path d="M4 7h16" />
          <path d="M9 7V4h6v3" />
          <path d="m7 7 1 13h8l1-13" />
          <path d="M10 10v7" />
          <path d="M14 10v7" />
        </>
      )}
    </svg>
  );
}

function VoiceWaveform({
  progress,
  recording = false,
}: {
  progress: number;
  recording?: boolean;
}) {
  const safeProgress =
    Math.max(
      0,
      Math.min(
        1,
        Number.isFinite(progress)
          ? progress
          : 0,
      ),
    );

  const activeBars =
    Math.round(
      safeProgress *
        VOICE_WAVEFORM_BAR_COUNT,
    );

  return (
    <span
      className={`incident-conversation__waveform${
        recording
          ? ' incident-conversation__waveform--recording'
          : ''
      }`}
      aria-hidden="true"
    >
      {Array.from(
        {
          length:
            VOICE_WAVEFORM_BAR_COUNT,
        },
        (_, index) => (
          <span
            key={`voice-wave-${index}`}
            className={`incident-conversation__waveform-bar${
              index < activeBars
                ? ' incident-conversation__waveform-bar--active'
                : ''
            }`}
          />
        ),
      )}
    </span>
  );
}

const INCIDENT_VOICE_PLAYBACK_STARTED_EVENT =
  'incident-voice-playback-started';

const MAX_CACHED_VOICE_PLAYBACK_BLOBS = 8;

function rememberVoicePlaybackBlob(
  cache: Map<string, Blob>,
  messageId: string,
  blob: Blob,
): void {
  cache.delete(messageId);
  cache.set(messageId, blob);

  while (
    cache.size >
    MAX_CACHED_VOICE_PLAYBACK_BLOBS
  ) {
    const oldestMessageId =
      cache.keys().next().value;

    if (
      typeof oldestMessageId !== 'string'
    ) {
      break;
    }

    cache.delete(oldestMessageId);
  }
}

function VoiceMessagePlayback({
  incidentId,
  message,
  accessTokenForTesting,
  playbackBlobCache,
  prefetch = false,
}: {
  incidentId: string;
  message: IncidentMessageView;
  accessTokenForTesting?: string;
  playbackBlobCache:
    Map<string, Blob>;
  prefetch?: boolean;
}) {
  const audioRef =
    useRef<HTMLAudioElement | null>(null);

  const voiceBlobRef =
    useRef<Blob | null>(null);

  const voiceBlobPromiseRef =
    useRef<Promise<Blob> | null>(null);

  const [loadingPlayback, setLoadingPlayback] =
    useState(false);

  const [playing, setPlaying] =
    useState(false);

  const [
    playbackSeconds,
    setPlaybackSeconds,
  ] = useState(0);

  const [playbackError, setPlaybackError] =
    useState<string | null>(null);

  const loadPlaybackBlob =
    useCallback(async (): Promise<Blob> => {
      if (voiceBlobRef.current) {
        return voiceBlobRef.current;
      }

      const cachedBlob =
        playbackBlobCache.get(
          message.id,
        );

      if (cachedBlob) {
        voiceBlobRef.current =
          cachedBlob;

        return cachedBlob;
      }

      if (voiceBlobPromiseRef.current) {
        return voiceBlobPromiseRef.current;
      }

      const loading =
        (async () => {
          const accessToken =
            await getBrowserAccessToken(
              accessTokenForTesting,
            );

          const playback =
            await createIncidentVoicePlayback(
              incidentId,
              message.id,
              accessToken,
            );

          const response =
            await fetch(
              playback.url,
              {
                cache: 'no-store',
                credentials: 'omit',
              },
            );

          if (!response.ok) {
            throw new Error(
              'Signed incident voice fetch failed.',
            );
          }

          const bytes =
            await response.arrayBuffer();

          if (bytes.byteLength === 0) {
            throw new Error(
              'Stored incident voice was empty.',
            );
          }

          const blob =
            new Blob(
              [bytes],
              {
                type:
                  message.attachment
                    ?.mimeType ||
                  'application/octet-stream',
              },
            );

          voiceBlobRef.current =
            blob;

          rememberVoicePlaybackBlob(
            playbackBlobCache,
            message.id,
            blob,
          );

          return blob;
        })();

      voiceBlobPromiseRef.current =
        loading;

      try {
        return await loading;
      } finally {
        if (
          voiceBlobPromiseRef.current ===
          loading
        ) {
          voiceBlobPromiseRef.current =
            null;
        }
      }
    }, [
      accessTokenForTesting,
      incidentId,
      message.id,
      message.attachment?.mimeType,
      playbackBlobCache,
    ]);

  useEffect(() => {
    const audio = audioRef.current;

    return () => {
      if (audio) {
        clearVoicePlaybackSource(
          audio,
        );
      }

    };
  }, []);

  useEffect(() => {
    if (!prefetch) {
      return;
    }

    void loadPlaybackBlob()
      .catch(() => {
        // Prefetch failure is silent.
        // A user-initiated play retries normally.
      });
  }, [
    loadPlaybackBlob,
    prefetch,
  ]);

  useEffect(() => {
    const stopForOtherPlayback = (
      event: Event,
    ) => {
      const playbackEvent =
        event as CustomEvent<string>;

      if (
        playbackEvent.detail ===
        message.id
      ) {
        return;
      }

      const audio =
        audioRef.current;

      if (!audio) {
        return;
      }

      clearVoicePlaybackSource(
        audio,
      );

      setPlaying(false);
      setPlaybackSeconds(0);
    };

    window.addEventListener(
      INCIDENT_VOICE_PLAYBACK_STARTED_EVENT,
      stopForOtherPlayback,
    );

    return () => {
      window.removeEventListener(
        INCIDENT_VOICE_PLAYBACK_STARTED_EVENT,
        stopForOtherPlayback,
      );
    };
  }, [
    message.id,
  ]);

  async function togglePlayback() {
    const audio = audioRef.current;

    if (!audio || loadingPlayback) {
      return;
    }

    if (playing) {
      clearVoicePlaybackSource(audio);
      setPlaying(false);
      setPlaybackSeconds(0);
      return;
    }

    setLoadingPlayback(true);
    setPlaybackError(null);

    try {
      const playbackBlob =
        await loadPlaybackBlob();

      window.dispatchEvent(
        new CustomEvent<string>(
          INCIDENT_VOICE_PLAYBACK_STARTED_EVENT,
          {
            detail: message.id,
          },
        ),
      );

      clearVoicePlaybackSource(audio);
      setPlaybackSeconds(0);

      audio.src =
        URL.createObjectURL(
          playbackBlob,
        );

      audio.muted = false;
      audio.volume = 1;

      await audio.play();

      setPlaying(true);
    } catch (error) {
      clearVoicePlaybackSource(audio);
      setPlaying(false);
      setPlaybackSeconds(0);

      if (
        error instanceof ApiRequestError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        setPlaybackError(
          'Your authenticated session cannot play this voice note.',
        );
      } else {
        setPlaybackError(
          'Voice playback is unavailable right now.',
        );
      }
    } finally {
      setLoadingPlayback(false);
    }
  }

  const totalPlaybackSeconds =
    typeof message.attachment
      ?.durationMs === 'number' &&
    Number.isFinite(
      message.attachment.durationMs,
    ) &&
    message.attachment.durationMs > 0
      ? Math.max(
          1,
          message.attachment.durationMs /
            1000,
        )
      : 0;

  const playbackProgress =
    totalPlaybackSeconds > 0
      ? playbackSeconds /
        totalPlaybackSeconds
      : 0;

  return (
    <div className="incident-conversation__voice-playback">
      <audio
        ref={audioRef}
        preload="none"
        onPause={() => {
          setPlaying(false);
        }}
        onTimeUpdate={(event) => {
          setPlaybackSeconds(
            event.currentTarget.currentTime,
          );
        }}
        onEnded={() => {
          const audio = audioRef.current;

          setPlaying(false);
          setPlaybackSeconds(0);

          if (audio) {
            clearVoicePlaybackSource(
              audio,
            );
          }
        }}
      />

      <button
        type="button"
        className="incident-conversation__voice-icon-button incident-conversation__voice-play"
        aria-label={
          loadingPlayback
            ? 'Loading voice note…'
            : playing
              ? 'Pause voice note'
              : 'Play voice note'
        }
        title={
          playing
            ? 'Pause voice note'
            : 'Play voice note'
        }
        disabled={loadingPlayback}
        onClick={() => {
          void togglePlayback();
        }}
      >
        <ConversationIcon
          name={
            playing
              ? 'pause'
              : 'play'
          }
        />
      </button>

      <div className="incident-conversation__voice-playback-body">
        <VoiceWaveform
          progress={playbackProgress}
        />

        <div className="incident-conversation__voice-playback-time">
          <span>
            {formatRecordingClock(
              Math.floor(
                playbackSeconds,
              ),
            )}
          </span>

          <span>
            {formatVoiceDuration(
              message.attachment
                ?.durationMs,
            )}
          </span>
        </div>
      </div>

      {playbackError ? (
        <span
          className="incident-conversation__voice-error"
          role="alert"
        >
          {playbackError}
        </span>
      ) : null}
    </div>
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

  const voiceRecorderRef =
    useRef<MediaRecorder | null>(null);

  const voiceStreamRef =
    useRef<MediaStream | null>(null);

  const voiceChunksRef =
    useRef<Blob[]>([]);

  const voiceStartedAtRef =
    useRef<number | null>(null);

  const voiceIntervalRef =
    useRef<ReturnType<typeof setInterval> | null>(
      null,
    );

  const voiceTimeoutRef =
    useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );

  const discardVoiceRecordingRef =
    useRef(false);

  const voiceMountedRef =
    useRef(true);

  const voiceRecordingAllowedRef =
    useRef(false);

  const voiceSendAfterStopRef =
    useRef(false);

  const voicePreviewAudioRef =
    useRef<HTMLAudioElement | null>(
      null,
    );

  const voicePlaybackBlobCacheRef =
    useRef<Map<string, Blob>>(
      new Map(),
    );

  const messageListRef =
    useRef<HTMLOListElement | null>(
      null,
    );

  const initialHistoryScrollRef =
    useRef(true);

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

  const [voiceStarting, setVoiceStarting] =
    useState(false);

  const [voiceRecording, setVoiceRecording] =
    useState(false);

  const [
    voiceRecordingSeconds,
    setVoiceRecordingSeconds,
  ] = useState(0);

  const [voiceDraft, setVoiceDraft] =
    useState<VoiceDraft | null>(null);

  const [voicePreviewUrl, setVoicePreviewUrl] =
    useState<string | null>(null);

  const [voiceSending, setVoiceSending] =
    useState(false);

  const [
    voicePreviewPlaying,
    setVoicePreviewPlaying,
  ] = useState(false);

  const [
    voicePreviewSeconds,
    setVoicePreviewSeconds,
  ] = useState(0);

  const readOnly =
    incidentStatus === 'RESOLVED' ||
    incidentStatus === 'CLOSED';

  const isUpdate =
    mode === 'update';

  const isOperations =
    mode === 'operations';

  const isCompact =
    isUpdate || isOperations;

  const canRecordVoice =
    (
      viewer === 'TOURIST' &&
      isUpdate
    ) ||
    (
      viewer === 'SOC' &&
      isOperations
    );

  const voicePreviewProgress =
    voiceDraft?.durationSeconds
      ? voicePreviewSeconds /
        voiceDraft.durationSeconds
      : 0;

  const voicePrefetchLimit =
    viewer === 'SOC'
      ? 6
      : 2;

  const voiceMessageIdsToPrefetch =
    new Set(
      messages
        .filter(
          (message) =>
            message.type === 'VOICE',
        )
        .slice(
          -voicePrefetchLimit,
        )
        .map(
          (message) =>
            message.id,
        ),
    );

  useLayoutEffect(() => {
    voiceRecordingAllowedRef.current =
      canRecordVoice &&
      !readOnly;
  }, [
    canRecordVoice,
    readOnly,
  ]);

  useEffect(() => {
    voiceMountedRef.current = true;

    return () => {
      voiceMountedRef.current = false;
      voiceRecordingAllowedRef.current =
        false;

      if (voiceIntervalRef.current) {
        clearInterval(
          voiceIntervalRef.current,
        );
      }

      if (voiceTimeoutRef.current) {
        clearTimeout(
          voiceTimeoutRef.current,
        );
      }

      const recorder =
        voiceRecorderRef.current;

      if (
        recorder &&
        recorder.state !== 'inactive'
      ) {
        discardVoiceRecordingRef.current =
          true;

        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        recorder.stop();
      }

      stopMediaStream(
        voiceStreamRef.current,
      );
    };
  }, []);

  useEffect(() => {
    return () => {
      if (voicePreviewUrl) {
        URL.revokeObjectURL(
          voicePreviewUrl,
        );
      }
    };
  }, [voicePreviewUrl]);

  useEffect(() => {
    const stopPreviewForOtherPlayback = (
      event: Event,
    ) => {
      const playbackEvent =
        event as CustomEvent<string>;

      if (
        playbackEvent.detail ===
        `draft:${incidentId}`
      ) {
        return;
      }

      const previewAudio =
        voicePreviewAudioRef.current;

      if (!previewAudio) {
        return;
      }

      previewAudio.pause();
      previewAudio.currentTime = 0;

      setVoicePreviewPlaying(false);
      setVoicePreviewSeconds(0);
    };

    window.addEventListener(
      INCIDENT_VOICE_PLAYBACK_STARTED_EVENT,
      stopPreviewForOtherPlayback,
    );

    return () => {
      window.removeEventListener(
        INCIDENT_VOICE_PLAYBACK_STARTED_EVENT,
        stopPreviewForOtherPlayback,
      );
    };
  }, [
    incidentId,
  ]);

  useEffect(() => {
    if (!readOnly) {
      return;
    }

    discardVoiceRecordingRef.current =
      true;

    if (voiceIntervalRef.current) {
      clearInterval(
        voiceIntervalRef.current,
      );

      voiceIntervalRef.current = null;
    }

    if (voiceTimeoutRef.current) {
      clearTimeout(
        voiceTimeoutRef.current,
      );

      voiceTimeoutRef.current = null;
    }

    const recorder =
      voiceRecorderRef.current;

    if (
      recorder &&
      recorder.state !== 'inactive'
    ) {
      recorder.stop();
    } else {
      stopMediaStream(
        voiceStreamRef.current,
      );

      voiceStreamRef.current = null;
      voiceRecorderRef.current = null;
    }

    if (voicePreviewUrl) {
      URL.revokeObjectURL(
        voicePreviewUrl,
      );
    }
  }, [
    readOnly,
    voicePreviewUrl,
  ]);

  async function startVoiceRecording() {
    if (
      !canRecordVoice ||
      readOnly ||
      voiceStarting ||
      voiceRecording ||
      voiceSending ||
      sending
    ) {
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setNoticeKind('error');
      setNotice(
        'Voice recording is not supported by this browser.',
      );
      return;
    }

    const mimeType =
      selectVoiceMimeType();

    if (!mimeType) {
      setNoticeKind('error');
      setNotice(
        'This browser does not provide a supported incident voice format.',
      );
      return;
    }

    setVoiceStarting(true);
    setNotice(null);

    try {
      const stream =
        await navigator.mediaDevices
          .getUserMedia({
            audio: true,
          });

      if (
        !voiceMountedRef.current ||
        !voiceRecordingAllowedRef.current
      ) {
        stopMediaStream(stream);
        return;
      }

      voiceStreamRef.current = stream;

      const recorder =
        new MediaRecorder(
          stream,
          {
            mimeType,
          },
        );

      voiceRecorderRef.current =
        recorder;

      voiceChunksRef.current = [];
      discardVoiceRecordingRef.current =
        false;

      const startedAt = Date.now();

      voiceStartedAtRef.current =
        startedAt;

      voiceSendAfterStopRef.current =
        false;

      const previewAudio =
        voicePreviewAudioRef.current;

      if (previewAudio) {
        previewAudio.pause();
        previewAudio.currentTime = 0;
      }

      setVoicePreviewPlaying(false);
      setVoicePreviewSeconds(0);
      setVoiceDraft(null);
      setVoicePreviewUrl(null);
      setVoiceRecordingSeconds(0);

      recorder.ondataavailable = (
        event,
      ) => {
        if (event.data.size > 0) {
          voiceChunksRef.current.push(
            event.data,
          );
        }
      };

      recorder.onerror = () => {
        discardVoiceRecordingRef.current =
          true;

        voiceSendAfterStopRef.current =
          false;

        setNoticeKind('error');
        setNotice(
          'The voice recording could not be completed. Try recording again.',
        );

        if (
          recorder.state !== 'inactive'
        ) {
          recorder.stop();
        }
      };

      recorder.onstop = () => {
        if (voiceIntervalRef.current) {
          clearInterval(
            voiceIntervalRef.current,
          );

          voiceIntervalRef.current =
            null;
        }

        if (voiceTimeoutRef.current) {
          clearTimeout(
            voiceTimeoutRef.current,
          );

          voiceTimeoutRef.current =
            null;
        }

        stopMediaStream(
          voiceStreamRef.current,
        );

        voiceStreamRef.current = null;
        voiceRecorderRef.current = null;

        const elapsedMs =
          voiceStartedAtRef.current ===
          null
            ? 0
            : Date.now() -
              voiceStartedAtRef.current;

        voiceStartedAtRef.current = null;

        const chunks =
          voiceChunksRef.current;

        voiceChunksRef.current = [];

        setVoiceRecording(false);
        setVoiceStarting(false);

        if (
          discardVoiceRecordingRef.current
        ) {
          discardVoiceRecordingRef.current =
            false;

          voiceSendAfterStopRef.current =
            false;

          setVoiceRecordingSeconds(0);
          return;
        }

        const recording =
          new Blob(
            chunks,
            {
              type:
                recorder.mimeType ||
                mimeType,
            },
          );

        if (recording.size === 0) {
          setVoiceRecordingSeconds(0);
          setNoticeKind('error');
          setNotice(
            'No audio was captured. Try recording the voice note again.',
          );
          return;
        }

        if (
          recording.size >
          MAX_VOICE_BYTES
        ) {
          setVoiceRecordingSeconds(0);
          setNoticeKind('error');
          setNotice(
            'The voice note is larger than the 5 MiB upload limit. Record a shorter note.',
          );
          return;
        }

        const durationSeconds =
          Math.max(
            1,
            Math.min(
              MAX_VOICE_SECONDS,
              Math.ceil(
                elapsedMs / 1000,
              ),
            ),
          );

        const previewUrl =
          URL.createObjectURL(
            recording,
          );

        setVoiceRecordingSeconds(
          durationSeconds,
        );

        const nextVoiceDraft:
          VoiceDraft = {
            blob: recording,
            clientMessageId:
              crypto.randomUUID(),
            durationSeconds,
            filename:
              voiceFilename(
                recorder.mimeType ||
                  mimeType,
              ),
          };

        setVoicePreviewPlaying(false);
        setVoicePreviewSeconds(0);
        setVoiceDraft(
          nextVoiceDraft,
        );

        setVoicePreviewUrl(
          previewUrl,
        );

        const shouldSend =
          voiceSendAfterStopRef.current;

        voiceSendAfterStopRef.current =
          false;

        if (shouldSend) {
          void persistVoiceDraft(
            nextVoiceDraft,
          );
        }
      };

      recorder.start(250);

      setVoiceRecording(true);
      setVoiceStarting(false);

      voiceIntervalRef.current =
        setInterval(() => {
          const elapsedSeconds =
            Math.min(
              MAX_VOICE_SECONDS,
              Math.floor(
                (
                  Date.now() -
                  startedAt
                ) / 1000,
              ),
            );

          setVoiceRecordingSeconds(
            elapsedSeconds,
          );
        }, 250);

      voiceTimeoutRef.current =
        setTimeout(() => {
          setVoiceRecordingSeconds(
            MAX_VOICE_SECONDS,
          );

          if (
            recorder.state !==
            'inactive'
          ) {
            recorder.stop();
          }
        }, MAX_VOICE_SECONDS * 1000);
    } catch {
      stopMediaStream(
        voiceStreamRef.current,
      );

      voiceStreamRef.current = null;
      voiceRecorderRef.current = null;
      voiceChunksRef.current = [];
      voiceStartedAtRef.current = null;

      setVoiceRecording(false);
      setVoiceStarting(false);

      setNoticeKind('error');
      setNotice(
        'Microphone access could not be started. Check browser permission and try again.',
      );
    }
  }

  function stopVoiceRecording(
    discard = false,
    sendAfterStop = false,
  ) {
    const recorder =
      voiceRecorderRef.current;

    if (discard) {
      discardVoiceRecordingRef.current =
        true;

      voiceSendAfterStopRef.current =
        false;
    } else if (sendAfterStop) {
      voiceSendAfterStopRef.current =
        true;
    }

    if (
      recorder &&
      recorder.state !== 'inactive'
    ) {
      recorder.stop();
      return;
    }

    if (discard) {
      stopMediaStream(
        voiceStreamRef.current,
      );

      voiceStreamRef.current = null;
      setVoiceRecording(false);
      setVoiceRecordingSeconds(0);
    }
  }

  async function toggleVoiceDraftPreview() {
    const audio =
      voicePreviewAudioRef.current;

    if (!audio) {
      return;
    }

    if (!audio.paused) {
      audio.pause();
      return;
    }

    window.dispatchEvent(
      new CustomEvent<string>(
        INCIDENT_VOICE_PLAYBACK_STARTED_EVENT,
        {
          detail:
            `draft:${incidentId}`,
        },
      ),
    );

    try {
      await audio.play();
    } catch {
      setNoticeKind('error');
      setNotice(
        'The recorded voice-note preview could not be played. You can retry or record it again.',
      );
    }
  }

  function cancelVoiceDraft() {
    if (voiceSending) {
      return;
    }

    voiceSendAfterStopRef.current =
      false;

    const previewAudio =
      voicePreviewAudioRef.current;

    if (previewAudio) {
      previewAudio.pause();
      previewAudio.currentTime = 0;
    }

    setVoicePreviewPlaying(false);
    setVoicePreviewSeconds(0);
    setVoiceDraft(null);
    setVoicePreviewUrl(null);
    setVoiceRecordingSeconds(0);
    setNotice(null);
  }

  async function persistVoiceDraft(
    draftToSend: VoiceDraft,
  ) {
    if (
      voiceSending ||
      sending ||
      readOnly
    ) {
      return;
    }

    setVoiceSending(true);
    setNotice(null);

    try {
      const accessToken =
        await getBrowserAccessToken(
          accessTokenForTesting,
        );

      const result =
        await createIncidentVoiceMessage(
          incidentId,
          draftToSend.clientMessageId,
          draftToSend.blob,
          draftToSend.filename,
          accessToken,
        );

      rememberVoicePlaybackBlob(
        voicePlaybackBlobCacheRef.current,
        result.message.id,
        draftToSend.blob,
      );

      setMessages((current) =>
        mergeMessages(
          current,
          [result.message],
        ),
      );

      const previewAudio =
        voicePreviewAudioRef.current;

      if (previewAudio) {
        previewAudio.pause();
        previewAudio.currentTime = 0;
      }

      setVoicePreviewPlaying(false);
      setVoicePreviewSeconds(0);
      setVoiceDraft(null);
      setVoicePreviewUrl(null);
      setVoiceRecordingSeconds(0);

      if (isCompact) {
        setNotice(null);
      } else {
        setNoticeKind('info');
        setNotice(
          result.created
            ? 'Voice note stored in the incident conversation.'
            : 'This voice note was already stored; the existing record is shown.',
        );
      }
    } catch (error) {
      setNoticeKind('error');

      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        setNotice(
          'This voice-note retry identifier conflicts with another stored message. Cancel this recording and create a new voice note.',
        );
      } else if (
        error instanceof ApiRequestError &&
        (
          error.status === 401 ||
          error.status === 403
        )
      ) {
        setNotice(
          'Your authenticated session cannot add voice notes to this incident.',
        );
      } else if (
        error instanceof ApiRequestError &&
        error.status === 413
      ) {
        setNotice(
          'The voice note exceeds the upload limit. Cancel it and record a shorter note.',
        );
      } else if (
        error instanceof ApiRequestError &&
        error.status === 400
      ) {
        setNotice(
          'The voice recording could not be accepted. Cancel it and record a new voice note.',
        );
      } else {
        setNotice(
          'The platform did not confirm whether this voice note was stored. Retry the same voice note without recording again.',
        );
      }
    } finally {
      setVoiceSending(false);
    }
  }

  async function sendVoiceMessage() {
    if (!voiceDraft) {
      return;
    }

    await persistVoiceDraft(
      voiceDraft,
    );
  }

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

  useLayoutEffect(() => {
    if (
      loading ||
      !initialHistoryScrollRef.current
    ) {
      return;
    }

    initialHistoryScrollRef.current =
      false;

    const messageList =
      messageListRef.current;

    if (
      !messageList ||
      messages.length === 0
    ) {
      return;
    }

    messageList.scrollTop =
      messageList.scrollHeight;
  }, [
    loading,
    messages.length,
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
          <ol
            ref={messageListRef}
            className="incident-conversation__messages"
          >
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
                  className={`incident-conversation__message incident-conversation__message--${participant} incident-conversation__message--${position}${message.type === 'VOICE' ? ' incident-conversation__message--voice' : ''}`}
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
                    <VoiceMessagePlayback
                      incidentId={incidentId}
                      message={message}
                      accessTokenForTesting={
                        accessTokenForTesting
                      }
                      playbackBlobCache={
                        voicePlaybackBlobCacheRef.current
                      }
                      prefetch={
                        voiceMessageIdsToPrefetch
                          .has(message.id)
                      }
                    />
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
            This incident is completed. Its
            conversation history remains available,
            but new messages cannot be added.
          </p>
        </div>
      ) : canRecordVoice ? (
        <div className="incident-conversation__composer incident-conversation__composer--chat">
          {voiceRecording ? (
            <div
              className="incident-conversation__voice-compose incident-conversation__voice-compose--recording"
              aria-label="Voice note"
            >
              <button
                type="button"
                className="incident-conversation__voice-icon-button incident-conversation__voice-icon-button--quiet"
                aria-label="Cancel"
                title="Delete recording"
                onClick={() => {
                  stopVoiceRecording(
                    true,
                  );
                }}
              >
                <ConversationIcon
                  name="trash"
                />
              </button>

              <span className="incident-conversation__recording-status">
                <span
                  className="incident-conversation__recording-dot"
                  aria-hidden="true"
                />
                Recording{' '}
                {formatRecordingClock(
                  voiceRecordingSeconds,
                )}
              </span>

              <VoiceWaveform
                progress={
                  voiceRecordingSeconds /
                  MAX_VOICE_SECONDS
                }
                recording
              />

              <button
                type="button"
                className="incident-conversation__voice-icon-button"
                aria-label="Stop"
                title="Pause and preview recording"
                onClick={() => {
                  stopVoiceRecording();
                }}
              >
                <ConversationIcon
                  name="pause"
                />
              </button>

              <button
                type="button"
                className="incident-conversation__voice-icon-button incident-conversation__voice-icon-button--primary"
                aria-label="Send voice note"
                title="Send voice note"
                onClick={() => {
                  stopVoiceRecording(
                    false,
                    true,
                  );
                }}
              >
                <ConversationIcon
                  name="send"
                />
              </button>
            </div>
          ) : voiceDraft &&
            voicePreviewUrl ? (
            <div
              className="incident-conversation__voice-compose incident-conversation__voice-compose--preview"
              aria-label="Voice note"
            >
              <audio
                ref={voicePreviewAudioRef}
                className="incident-conversation__voice-preview"
                src={voicePreviewUrl}
                preload="metadata"
                aria-label="Voice note preview"
                onPlay={() => {
                  setVoicePreviewPlaying(
                    true,
                  );
                }}
                onPause={() => {
                  setVoicePreviewPlaying(
                    false,
                  );
                }}
                onTimeUpdate={(event) => {
                  setVoicePreviewSeconds(
                    event.currentTarget
                      .currentTime,
                  );
                }}
                onEnded={(event) => {
                  event.currentTarget
                    .currentTime = 0;

                  setVoicePreviewPlaying(
                    false,
                  );
                  setVoicePreviewSeconds(
                    0,
                  );
                }}
              />

              <button
                type="button"
                className="incident-conversation__voice-icon-button incident-conversation__voice-icon-button--quiet"
                aria-label="Cancel"
                title="Delete recording"
                disabled={voiceSending}
                onClick={
                  cancelVoiceDraft
                }
              >
                <ConversationIcon
                  name="trash"
                />
              </button>

              <button
                type="button"
                className="incident-conversation__voice-icon-button"
                aria-label={
                  voicePreviewPlaying
                    ? 'Pause recorded audio'
                    : 'Play recorded audio'
                }
                title={
                  voicePreviewPlaying
                    ? 'Pause preview'
                    : 'Play preview'
                }
                disabled={voiceSending}
                onClick={() => {
                  void toggleVoiceDraftPreview();
                }}
              >
                <ConversationIcon
                  name={
                    voicePreviewPlaying
                      ? 'pause'
                      : 'play'
                  }
                />
              </button>

              <div className="incident-conversation__voice-preview-body">
                <VoiceWaveform
                  progress={
                    voicePreviewProgress
                  }
                />

                <div className="incident-conversation__voice-preview-time">
                  <span>
                    {formatRecordingClock(
                      Math.floor(
                        voicePreviewSeconds,
                      ),
                    )}
                  </span>

                  <span>
                    {formatRecordingClock(
                      voiceDraft.durationSeconds,
                    )}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="incident-conversation__voice-icon-button"
                aria-label="Record voice note"
                title="Record again"
                disabled={
                  voiceSending ||
                  sending
                }
                onClick={() => {
                  cancelVoiceDraft();
                  void startVoiceRecording();
                }}
              >
                <ConversationIcon
                  name="mic"
                />
              </button>

              <button
                type="button"
                className="incident-conversation__voice-icon-button incident-conversation__voice-icon-button--primary"
                aria-label={
                  voiceSending
                    ? 'Sending voice note…'
                    : 'Send voice note'
                }
                title="Send voice note"
                disabled={
                  voiceSending ||
                  sending
                }
                onClick={() => {
                  void sendVoiceMessage();
                }}
              >
                <ConversationIcon
                  name="send"
                />
              </button>
            </div>
          ) : (
            <div className="incident-conversation__chat-row">
              <textarea
                id={`incident-message-${incidentId}`}
                className="incident-conversation__chat-input"
                aria-label={
                  viewer === 'SOC'
                    ? 'Message'
                    : 'Describe your situation'
                }
                value={draft}
                rows={1}
                maxLength={MAX_TEXT_LENGTH}
                placeholder="Message"
                disabled={
                  sending ||
                  voiceSending ||
                  voiceStarting
                }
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
                    retryRef.current =
                      null;
                  }
                }}
              />

              <button
                type="button"
                className="incident-conversation__chat-action"
                aria-label={
                  draft.trim()
                    ? viewer === 'SOC'
                      ? 'Send message'
                      : 'Send update'
                    : voiceStarting
                      ? 'Starting microphone…'
                      : 'Record voice note'
                }
                title={
                  draft.trim()
                    ? viewer === 'SOC'
                      ? 'Send message'
                      : 'Send update'
                    : 'Record voice note'
                }
                disabled={
                  sending ||
                  voiceSending ||
                  voiceStarting
                }
                onClick={() => {
                  if (draft.trim()) {
                    void sendMessage();
                    return;
                  }

                  void startVoiceRecording();
                }}
              >
                <ConversationIcon
                  name={
                    draft.trim()
                      ? 'send'
                      : 'mic'
                  }
                />
              </button>
            </div>
          )}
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
            disabled={
              sending ||
              voiceSending ||
              voiceRecording ||
              voiceStarting
            }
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
                voiceSending ||
                voiceRecording ||
                voiceStarting ||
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
