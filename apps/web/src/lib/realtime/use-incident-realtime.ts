'use client';

import {
  useEffect,
  useRef,
} from 'react';
import {
  io,
  type Socket,
} from 'socket.io-client';
import {
  getBrowserAccessToken,
} from '@/lib/auth/browser-access-token';
import {
  getPublicWebEnvironment,
} from '@/lib/config/public-env';

type IncidentRealtimeScope =
  | 'soc'
  | 'user'
  | 'incident';

interface UseIncidentRealtimeInvalidationOptions {
  scope: IncidentRealtimeScope;
  incidentId?: string;
  enabled?: boolean;
  accessTokenForTesting?: string;
  enableRealtimeForTesting?: boolean;
  realtimeBaseUrlForTesting?: string;
  onInvalidate: () =>
    | void
    | Promise<void>;
}

interface IncidentInvalidationPayload {
  incidentId: string;
}

function isIncidentInvalidationPayload(
  value: unknown,
): value is IncidentInvalidationPayload {
  if (
    !value ||
    typeof value !== 'object'
  ) {
    return false;
  }

  const incidentId = (
    value as {
      incidentId?: unknown;
    }
  ).incidentId;

  return (
    typeof incidentId === 'string' &&
    incidentId.length > 0
  );
}

function eventNameForScope(
  scope: IncidentRealtimeScope,
):
  | 'soc:incident-changed'
  | 'user:incident-changed'
  | 'incident:changed' {
  if (scope === 'soc') {
    return 'soc:incident-changed';
  }

  if (scope === 'user') {
    return 'user:incident-changed';
  }

  return 'incident:changed';
}

export function useIncidentRealtimeInvalidation({
  scope,
  incidentId,
  enabled = true,
  accessTokenForTesting,
  enableRealtimeForTesting = false,
  realtimeBaseUrlForTesting,
  onInvalidate,
}: UseIncidentRealtimeInvalidationOptions) {
  const onInvalidateRef =
    useRef(onInvalidate);

  useEffect(() => {
    onInvalidateRef.current =
      onInvalidate;
  }, [onInvalidate]);

  useEffect(() => {
    if (
      !enabled ||
      (
        scope === 'incident' &&
        !incidentId
      )
    ) {
      return;
    }

    /*
     * Existing Playwright harnesses remain realtime-disabled.
     * Only the dedicated Stage 9 development harness may opt
     * into its isolated Socket.IO test server.
     */
    const realtimeTestingEnabled =
      process.env.NODE_ENV !== 'production' &&
      enableRealtimeForTesting;

    if (
      accessTokenForTesting &&
      !realtimeTestingEnabled
    ) {
      return;
    }

    const { apiBaseUrl } =
      getPublicWebEnvironment();

    const realtimeBaseUrl =
      realtimeTestingEnabled &&
      realtimeBaseUrlForTesting
        ? realtimeBaseUrlForTesting
        : apiBaseUrl;

    let disposed = false;
    let hasConnected = false;
    let refreshRunning = false;
    let refreshPending = false;
    let reauthenticateRequested =
      false;

    let reauthenticateTimer:
      | ReturnType<typeof setTimeout>
      | null = null;

    const socket: Socket = io(
      realtimeBaseUrl,
      {
        autoConnect: false,
        reconnection: true,

        /*
         * Socket.IO invokes this again for a new connection,
         * including transport reconnection. Never persist the
         * bearer token in the URL or treat a previous token as
         * indefinitely valid.
         */
        auth: (callback) => {
          void getBrowserAccessToken(
            realtimeTestingEnabled
              ? accessTokenForTesting
              : undefined,
          )
            .then(
              (accessToken) => {
                callback({
                  accessToken,
                });
              },
            )
            .catch(() => {
              callback({
                accessToken: '',
              });
            });
        },
      },
    );

    const requestCanonicalReload =
      () => {
        if (disposed) {
          return;
        }

        if (refreshRunning) {
          refreshPending = true;
          return;
        }

        refreshRunning = true;

        void Promise.resolve(
          onInvalidateRef.current(),
        )
          .catch(() => {
            /*
             * Realtime is only an invalidation hint.
             * Existing HTTP/manual refresh paths remain
             * authoritative and retain their own UI errors.
             */
          })
          .finally(() => {
            refreshRunning = false;

            if (
              refreshPending &&
              !disposed
            ) {
              refreshPending = false;
              requestCanonicalReload();
            }
          });
      };

    const handleInvalidation = (
      payload: unknown,
    ) => {
      if (
        !isIncidentInvalidationPayload(
          payload,
        )
      ) {
        return;
      }

      if (
        scope === 'incident' &&
        payload.incidentId !==
          incidentId
      ) {
        return;
      }

      requestCanonicalReload();
    };

    const subscribeToIncident =
      () => {
        if (
          scope !== 'incident' ||
          !incidentId
        ) {
          return;
        }

        socket.emit(
          'incident:subscribe',
          {
            incidentId,
          },
          () => {
            /*
             * Authorization is enforced by the API.
             * A denied subscription exposes no additional
             * incident data and needs no client-side trust.
             */
          },
        );
      };

    const handleConnect = () => {
      subscribeToIncident();

      /*
       * Initial HTTP loading already supplies canonical state.
       * After any later reconnection, refetch because socket
       * events missed while offline are not replayed.
       */
      if (hasConnected) {
        requestCanonicalReload();
      }

      hasConnected = true;
    };

    const handleReauthenticate =
      () => {
        reauthenticateRequested =
          true;
      };

    const handleDisconnect = (
      reason: string,
    ) => {
      if (
        disposed ||
        !reauthenticateRequested ||
        reason !==
          'io server disconnect'
      ) {
        return;
      }

      reauthenticateRequested =
        false;

      reauthenticateTimer =
        setTimeout(() => {
          reauthenticateTimer =
            null;

          if (!disposed) {
            /*
             * Server-forced disconnects do not reconnect
             * automatically. connect() invokes the auth
             * callback again and therefore retrieves the
             * current Supabase session token.
             */
            socket.connect();
          }
        }, 250);
    };

    const eventName =
      eventNameForScope(scope);

    socket.on(
      eventName,
      handleInvalidation,
    );

    socket.on(
      'connect',
      handleConnect,
    );

    socket.on(
      'realtime:reauthenticate',
      handleReauthenticate,
    );

    socket.on(
      'disconnect',
      handleDisconnect,
    );

    socket.connect();

    return () => {
      disposed = true;

      if (reauthenticateTimer) {
        clearTimeout(
          reauthenticateTimer,
        );
      }

      socket.off(
        eventName,
        handleInvalidation,
      );

      socket.off(
        'connect',
        handleConnect,
      );

      socket.off(
        'realtime:reauthenticate',
        handleReauthenticate,
      );

      socket.off(
        'disconnect',
        handleDisconnect,
      );

      socket.disconnect();
    };
  }, [
    accessTokenForTesting,
    enableRealtimeForTesting,
    enabled,
    incidentId,
    realtimeBaseUrlForTesting,
    scope,
  ]);
}
