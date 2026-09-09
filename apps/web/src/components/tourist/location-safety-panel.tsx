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
  submitTouristLocation,
  type GeofenceWarningView,
  type TouristLocationUpdateView,
} from '@/lib/api/location';
import {
  getBrowserSupabaseClient,
} from '@/lib/supabase/browser';

type MonitorState =
  | 'idle'
  | 'monitoring'
  | 'error';

interface LocationSafetyPanelProps {
  accessTokenForTesting?: string;
}

const GEOLOCATION_PERMISSION_DENIED = 1;
const GEOLOCATION_POSITION_UNAVAILABLE = 2;
const GEOLOCATION_TIMEOUT = 3;

async function getAccessToken(
  accessTokenForTesting?: string,
): Promise<string> {
  /*
   * The override exists only for the development-only
   * Playwright harness. Production builds always ignore it.
   */
  if (
    process.env.NODE_ENV !== 'production' &&
    accessTokenForTesting
  ) {
    return accessTokenForTesting;
  }
  const client =
    getBrowserSupabaseClient();

  if (!client) {
    throw new Error(
      'Authentication is not configured for this environment.',
    );
  }

  const {
    data,
    error,
  } = await client.auth.getSession();

  const accessToken =
    data.session?.access_token ?? null;

  if (error || !accessToken) {
    throw new Error(
      'Your authenticated session is no longer available.',
    );
  }

  return accessToken;
}

function positionInput(
  position: GeolocationPosition,
) {
  const timestamp =
    Number.isFinite(position.timestamp) &&
    position.timestamp > 0
      ? position.timestamp
      : Date.now();

  return {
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
      new Date(timestamp).toISOString(),
  };
}

function locationErrorMessage(
  error: GeolocationPositionError,
): string {
  if (
    error.code ===
    GEOLOCATION_PERMISSION_DENIED
  ) {
    return (
      'Location permission was denied. ' +
      'Allow location access for this site in your browser settings ' +
      'if you want to use location-aware safety information.'
    );
  }

  if (
    error.code ===
    GEOLOCATION_POSITION_UNAVAILABLE
  ) {
    return (
      'Your current location is unavailable. ' +
      'Check device location services and try again.'
    );
  }

  if (
    error.code ===
    GEOLOCATION_TIMEOUT
  ) {
    return (
      'Location acquisition timed out. ' +
      'Move to a place with a clearer location signal and try again.'
    );
  }

  return (
    'Your location could not be determined right now. ' +
    'Other platform features remain available.'
  );
}

function stateHeading(
  result: TouristLocationUpdateView,
): string {
  if (!result.coverage.available) {
    return 'Mapped coverage unavailable';
  }

  if (
    result.overallState === 'INSIDE'
  ) {
    return 'Inside a mapped risk zone';
  }

  if (
    result.overallState ===
    'APPROACHING'
  ) {
    return 'Approaching a mapped risk zone';
  }

  return 'No mapped risk zone detected';
}

function stateDescription(
  result: TouristLocationUpdateView,
): string {
  if (!result.coverage.available) {
    return (
      'No mapped risk-zone dataset is available for this reported location. ' +
      'This does not mean the area is safe.'
    );
  }

  if (
    result.overallState === 'INSIDE'
  ) {
    return (
      'Your reported location is inside at least one active mapped risk-zone boundary. ' +
      'Review the zone guidance below and use appropriate caution.'
    );
  }

  if (
    result.overallState ===
    'APPROACHING'
  ) {
    return (
      'Your reported location is within the configured warning distance of an active mapped risk zone.'
    );
  }

  return (
    'Mapped coverage exists at this location, but no active mapped risk zone is currently detected. ' +
    'This is not a guarantee of safety.'
  );
}

function formatDistance(
  distanceM: number,
): string {
  if (distanceM >= 1000) {
    return `${(distanceM / 1000).toFixed(1)} km`;
  }

  return `${Math.max(
    0,
    Math.round(distanceM),
  )} m`;
}

export function LocationSafetyPanel({
  accessTokenForTesting,
}: LocationSafetyPanelProps = {}) {
  const watchIdRef =
    useRef<number | null>(null);

  const processingRef =
    useRef(false);

  const pendingPositionRef =
    useRef<GeolocationPosition | null>(
      null,
    );

  const mountedRef =
    useRef(true);

  const [monitorState, setMonitorState] =
    useState<MonitorState>('idle');

  const [result, setResult] =
    useState<TouristLocationUpdateView | null>(
      null,
    );

  const [latestWarning, setLatestWarning] =
    useState<GeofenceWarningView | null>(
      null,
    );

  const [message, setMessage] =
    useState<string | null>(null);

  const [sending, setSending] =
    useState(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (
        watchIdRef.current !== null &&
        'geolocation' in navigator
      ) {
        navigator.geolocation.clearWatch(
          watchIdRef.current,
        );
      }
    };
  }, []);

  async function sendPosition(
    position: GeolocationPosition,
  ): Promise<void> {
    if (!mountedRef.current) {
      return;
    }

    setSending(true);
    setMessage(null);

    try {
      const accessToken =
        await getAccessToken(
          accessTokenForTesting,
        );

      const update =
        await submitTouristLocation(
          positionInput(position),
          accessToken,
        );

      if (!mountedRef.current) {
        return;
      }

      setResult(update);

      if (update.warnings.length > 0) {
        setLatestWarning(
          update.warnings[
            update.warnings.length - 1
          ],
        );
      } else if (
        update.overallState ===
          'OUTSIDE' ||
        update.overallState === null
      ) {
        setLatestWarning(null);
      }
    } catch (error) {
      if (!mountedRef.current) {
        return;
      }

      if (
        error instanceof ApiRequestError &&
        error.status === 409
      ) {
        setMessage(
          'A newer location update has already been processed.',
        );
        return;
      }

      setMessage(
        'Location was obtained, but the safety service could not process it. Please try again.',
      );
    } finally {
      if (mountedRef.current) {
        setSending(false);
      }
    }
  }

  async function processQueuedPositions() {
    if (processingRef.current) {
      return;
    }

    processingRef.current = true;

    try {
      while (
        pendingPositionRef.current &&
        mountedRef.current
      ) {
        const position =
          pendingPositionRef.current;

        pendingPositionRef.current =
          null;

        await sendPosition(position);
      }
    } finally {
      processingRef.current = false;
    }
  }

  function queuePosition(
    position: GeolocationPosition,
  ) {
    pendingPositionRef.current =
      position;

    void processQueuedPositions();
  }

  function stopMonitoring() {
    if (
      watchIdRef.current !== null &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(
        watchIdRef.current,
      );
    }

    watchIdRef.current = null;
    pendingPositionRef.current = null;
    setMonitorState('idle');
  }

  function handleGeolocationError(
    error: GeolocationPositionError,
  ) {
    setMessage(
      locationErrorMessage(error),
    );
    setMonitorState('error');

    if (
      error.code ===
      GEOLOCATION_PERMISSION_DENIED
    ) {
      stopMonitoring();
      setMonitorState('error');
    }
  }

  function startMonitoring() {
    setMessage(null);

    if (
      !('geolocation' in navigator)
    ) {
      setMonitorState('error');
      setMessage(
        'This browser does not provide geolocation support. Other platform features remain available.',
      );
      return;
    }

    if (watchIdRef.current !== null) {
      return;
    }

    const watchId =
      navigator.geolocation.watchPosition(
        queuePosition,
        handleGeolocationError,
        {
          enableHighAccuracy: true,
          maximumAge: 10_000,
          timeout: 15_000,
        },
      );

    watchIdRef.current = watchId;
    setMonitorState('monitoring');
  }

  const isMonitoring =
    monitorState === 'monitoring';

  return (
    <div className="location-safety">
      <section
        className="location-safety__control"
        aria-labelledby="location-monitoring-title"
      >
        <div>
          <span className="app-page__eyebrow">
            Location monitoring
          </span>

          <h2 id="location-monitoring-title">
            Safety overview
          </h2>

          <p>
            Share your browser location to check the
            platform&apos;s mapped risk-zone data. Location
            access starts only when you choose to enable it.
          </p>
        </div>

        <div className="location-safety__actions">
          {isMonitoring ? (
            <button
              type="button"
              className="button button--secondary"
              onClick={stopMonitoring}
            >
              Stop location monitoring
            </button>
          ) : (
            <button
              type="button"
              className="button button--primary"
              onClick={startMonitoring}
            >
              Start location monitoring
            </button>
          )}

          <span
            className="location-safety__monitor-state"
            aria-live="polite"
          >
            {isMonitoring
              ? sending
                ? 'Monitoring · checking location…'
                : 'Location monitoring active'
              : 'Location monitoring off'}
          </span>
        </div>

        <div
          className="location-safety__snapshot"
          aria-live="polite"
        >
          <div>
            <span>
              {isMonitoring
                ? 'Monitoring status'
                : 'Last safety check'}
            </span>

            <strong>
              {result
                ? stateHeading(result)
                : isMonitoring
                  ? 'Checking mapped status…'
                  : 'Not checked yet'}
            </strong>
          </div>

          <span className="location-safety__snapshot-meta">
            {result
              ? `${isMonitoring
                  ? 'Latest check'
                  : 'Last checked'} · ±${Math.round(
                    result.currentLocation
                      .accuracyM,
                  )} m`
              : 'Enable monitoring to evaluate mapped risk-zone data.'}
          </span>
        </div>

        <p className="location-safety__privacy">
          The platform retains only your latest precise
          location for location-aware checks. Stop monitoring
          at any time to prevent further browser location
          updates.
        </p>
      </section>

      {message ? (
        <div
          className="form-message form-message--error"
          role="alert"
        >
          {message}
        </div>
      ) : null}

      {latestWarning ? (
        <section
          className="location-alert"
          aria-live="assertive"
          aria-labelledby="location-alert-title"
        >
          <span className="location-alert__label">
            Safety alert
          </span>

          <h2 id="location-alert-title">
            {latestWarning.type === 'ENTRY'
              ? 'Mapped risk-zone entry'
              : 'Mapped risk zone ahead'}
          </h2>

          <p>{latestWarning.message}</p>
        </section>
      ) : null}

      {result ? (
        <details className="location-safety__details">
          <summary>
            View location safety details
          </summary>

          <div className="location-safety__details-body">
            <section
            className={`location-status location-status--${
              result.overallState?.toLowerCase() ??
              'unsupported'
            }`}
            aria-labelledby="location-status-title"
          >
            <div>
              <span className="location-status__label">
                {isMonitoring
                  ? 'Current mapped status'
                  : 'Last checked mapped status'}
              </span>

              <h2 id="location-status-title">
                {stateHeading(result)}
              </h2>

              <p>
                {stateDescription(result)}
              </p>
            </div>

            <dl className="location-status__facts">
              <div>
                <dt>Location accuracy</dt>
                <dd>
                  ±
                  {Math.round(
                    result.currentLocation
                      .accuracyM,
                  )}{' '}
                  m
                </dd>
              </div>

              <div>
                <dt>Last captured</dt>
                <dd>
                  {new Date(
                    result.currentLocation
                      .capturedAt,
                  ).toLocaleString()}
                </dd>
              </div>

              <div>
                <dt>Reported position</dt>
                <dd>
                  {result.currentLocation.latitude.toFixed(
                    5,
                  )}
                  ,{' '}
                  {result.currentLocation.longitude.toFixed(
                    5,
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {result.coverage.available ? (
            <section
              className="location-coverage"
              aria-labelledby="location-coverage-title"
            >
              <div className="location-section-heading">
                <div>
                  <span className="app-page__eyebrow">
                    Mapped dataset
                  </span>

                  <h2 id="location-coverage-title">
                    Coverage information
                  </h2>
                </div>
              </div>

              <ul className="location-coverage__list">
                {result.coverage.regions.map(
                  (region) => (
                    <li key={region.id}>
                      <strong>{region.name}</strong>
                      <span>
                        {[
                          region.district,
                          region.state,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          ) : (
            <section
              className="location-unsupported"
              aria-labelledby="location-unsupported-title"
            >
              <span className="app-page__eyebrow">
                Unsupported area
              </span>

              <h2 id="location-unsupported-title">
                No mapped risk-zone information for this area
              </h2>

              <p>
                The platform remains usable, but it cannot
                provide mapped hazard-zone status for this
                reported location. Absence of coverage must
                not be interpreted as evidence that the area
                is safe.
              </p>
            </section>
          )}

          {result.zones.length > 0 ? (
            <section
              className="location-zones"
              aria-labelledby="location-zones-title"
            >
              <div className="location-section-heading">
                <div>
                  <span className="app-page__eyebrow">
                    Active mapped zones
                  </span>

                  <h2 id="location-zones-title">
                    Relevant risk zones
                  </h2>
                </div>
              </div>

              <div className="location-zones__grid">
                {result.zones.map(
                  (zone) => (
                    <article
                      className="location-zone-card"
                      key={zone.id}
                    >
                      <div className="location-zone-card__top">
                        <div>
                          <span className="location-zone-card__state">
                            {zone.state ===
                            'INSIDE'
                              ? 'Inside'
                              : 'Approaching'}
                          </span>

                          <h3>{zone.name}</h3>
                        </div>

                        <span className="location-zone-card__severity">
                          {zone.severity}
                        </span>
                      </div>

                      <dl>
                        <div>
                          <dt>Category</dt>
                          <dd>
                            {zone.category.replaceAll(
                              '_',
                              ' ',
                            )}
                          </dd>
                        </div>

                        <div>
                          <dt>
                            Distance to mapped boundary
                          </dt>
                          <dd>
                            {formatDistance(
                              zone.distanceToBoundaryM,
                            )}
                          </dd>
                        </div>
                      </dl>

                      {zone.advisoryText ? (
                        <p className="location-zone-card__advisory">
                          {zone.advisoryText}
                        </p>
                      ) : null}

                      {zone.isSynthetic ? (
                        <p className="location-zone-card__synthetic">
                          Synthetic demonstration data
                        </p>
                      ) : null}
                    </article>
                  ),
                )}
              </div>
            </section>
          ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
