'use client';

import Link from 'next/link';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  importLibrary,
  setOptions,
} from '@googlemaps/js-api-loader';
import {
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

const GOOGLE_MAPS_API_KEY =
  process.env
    .NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    ?.trim() ?? '';

interface GoogleIncidentOperationalMapProps {
  accessTokenForTesting?: string;
  disableInteractiveMapForTesting?: boolean;
  incidentDetailHrefForTesting?: string;
}

const DEFAULT_CENTER = {
  lat: 26.5,
  lng: 93.5,
};

const DEFAULT_MAP_ZOOM = 5;
const SINGLE_INCIDENT_OVERVIEW_ZOOM = 14;
const SINGLE_INCIDENT_FIT_ZOOM = 15;
const INCIDENT_FOCUS_ZOOM = 16;
const OPERATOR_LOCATION_ZOOM = 16;
const MULTI_INCIDENT_MAX_ZOOM = 13;

const FIREFOX_BUTTON_STATE_ATTRIBUTES = {
  autoComplete: 'off',
} as const;

type GoogleMapMode =
  | 'ROADMAP'
  | 'SATELLITE'
  | 'HYBRID'
  | 'TERRAIN';

interface GoogleMapModeOption {
  id: GoogleMapMode;
  label: string;
  mapTypeId:
    | 'roadmap'
    | 'satellite'
    | 'hybrid'
    | 'terrain';
}

const GOOGLE_MAP_MODE_OPTIONS:
  GoogleMapModeOption[] = [
    {
      id: 'ROADMAP',
      label: 'Map',
      mapTypeId: 'roadmap',
    },
    {
      id: 'SATELLITE',
      label: 'Satellite',
      mapTypeId: 'satellite',
    },
    {
      id: 'HYBRID',
      label: 'Hybrid',
      mapTypeId: 'hybrid',
    },
    {
      id: 'TERRAIN',
      label: 'Terrain',
      mapTypeId: 'terrain',
    },
  ];

const statusOrder = {
  REPORTED: 0,
  ACKNOWLEDGED: 1,
  TRIAGED: 2,
  ASSIGNED: 3,
  RESPONDING: 4,
  RESOLVED: 5,
  CLOSED: 6,
} as const;

const legendStatuses:
  IncidentStatus[] = [
    'REPORTED',
    'ACKNOWLEDGED',
    'TRIAGED',
    'ASSIGNED',
    'RESPONDING',
    'RESOLVED',
    'CLOSED',
  ];

let googleLoaderConfigured =
  false;

function configureGoogleLoader() {
  if (googleLoaderConfigured) {
    return;
  }

  setOptions({
    key: GOOGLE_MAPS_API_KEY,
    v: 'weekly',
  });

  googleLoaderConfigured = true;
}

function formatDateTime(
  value: string,
): string {
  return new Intl.DateTimeFormat(
    'en-IN',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  ).format(
    new Date(value),
  );
}

function orderIncidents(
  incidents: SocIncidentView[],
): SocIncidentView[] {
  return [...incidents].sort(
    (left, right) => {
      const stateDifference =
        statusOrder[left.status] -
        statusOrder[right.status];

      if (stateDifference !== 0) {
        return stateDifference;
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

async function fetchIncidents(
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

interface GoogleMarkerRecord {
  marker:
    google.maps.marker.AdvancedMarkerElement;
  element: HTMLButtonElement;
  incidentId: string;
}

const googleCameraAnimationFrames =
  new WeakMap<
    google.maps.Map,
    number
  >();

function cancelGoogleMapCameraAnimation(
  map: google.maps.Map,
) {
  if (typeof window === 'undefined') {
    return;
  }

  const frame =
    googleCameraAnimationFrames.get(
      map,
    );

  if (frame === undefined) {
    return;
  }

  window.cancelAnimationFrame(
    frame,
  );

  googleCameraAnimationFrames.delete(
    map,
  );
}

function animateGoogleMapCamera(
  map: google.maps.Map,
  center: google.maps.LatLngLiteral,
  targetZoom: number,
  duration = 520,
) {
  cancelGoogleMapCameraAnimation(
    map,
  );

  if (
    typeof window === 'undefined' ||
    window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
  ) {
    map.moveCamera({
      center,
      zoom: targetZoom,
    });

    return;
  }

  const startCenter =
    map.getCenter();

  const startZoom =
    map.getZoom();

  if (
    !startCenter ||
    startZoom === undefined
  ) {
    map.moveCamera({
      center,
      zoom: targetZoom,
    });

    return;
  }

  const startLat =
    startCenter.lat();

  const startLng =
    startCenter.lng();

  let longitudeDelta =
    center.lng - startLng;

  if (longitudeDelta > 180) {
    longitudeDelta -= 360;
  } else if (
    longitudeDelta < -180
  ) {
    longitudeDelta += 360;
  }

  const latitudeDelta =
    center.lat - startLat;

  const zoomDelta =
    targetZoom - startZoom;

  const startedAt =
    performance.now();

  const animate = (
    now: number,
  ) => {
    const progress =
      Math.min(
        (now - startedAt) /
          duration,
        1,
      );

    const eased =
      1 -
      Math.pow(
        1 - progress,
        3,
      );

    let longitude =
      startLng +
      longitudeDelta *
        eased;

    if (longitude > 180) {
      longitude -= 360;
    } else if (
      longitude < -180
    ) {
      longitude += 360;
    }

    map.moveCamera({
      center: {
        lat:
          startLat +
          latitudeDelta *
            eased,
        lng: longitude,
      },
      zoom:
        startZoom +
        zoomDelta *
          eased,
    });

    if (progress >= 1) {
      googleCameraAnimationFrames.delete(
        map,
      );

      return;
    }

    const frame =
      window.requestAnimationFrame(
        animate,
      );

    googleCameraAnimationFrames.set(
      map,
      frame,
    );
  };

  const frame =
    window.requestAnimationFrame(
      animate,
    );

  googleCameraAnimationFrames.set(
    map,
    frame,
  );
}

function fitGoogleMapToIncidents(
  map: google.maps.Map,
  incidents: SocIncidentView[],
  animated: boolean,
) {
  const located =
    incidents.filter(
      (incident) =>
        Boolean(
          incident.location,
        ),
    );

  if (located.length === 0) {
    if (animated) {
      animateGoogleMapCamera(
        map,
        DEFAULT_CENTER,
        DEFAULT_MAP_ZOOM,
        560,
      );
    } else {
      map.moveCamera({
        center:
          DEFAULT_CENTER,
        zoom:
          DEFAULT_MAP_ZOOM,
      });
    }

    return;
  }

  if (located.length === 1) {
    const location =
      located[0].location;

    if (!location) {
      return;
    }

    const center = {
      lat: location.latitude,
      lng: location.longitude,
    };

    if (animated) {
      animateGoogleMapCamera(
        map,
        center,
        SINGLE_INCIDENT_FIT_ZOOM,
      );
    } else {
      map.moveCamera({
        center,
        zoom:
          SINGLE_INCIDENT_OVERVIEW_ZOOM,
      });
    }

    return;
  }

  const bounds =
    new google.maps.LatLngBounds();

  for (
    const incident
    of located
  ) {
    if (!incident.location) {
      continue;
    }

    bounds.extend({
      lat:
        incident.location.latitude,
      lng:
        incident.location.longitude,
    });
  }

  map.fitBounds(
    bounds,
    72,
  );

  google.maps.event.addListenerOnce(
    map,
    'idle',
    () => {
      const zoom =
        map.getZoom();

      if (
        zoom !== undefined &&
        zoom >
          MULTI_INCIDENT_MAX_ZOOM
      ) {
        map.setZoom(
          MULTI_INCIDENT_MAX_ZOOM,
        );
      }
    },
  );
}

export function GoogleIncidentOperationalMap({
  accessTokenForTesting,
  disableInteractiveMapForTesting = false,
  incidentDetailHrefForTesting,
}: GoogleIncidentOperationalMapProps = {}) {
  const mapStageRef =
    useRef<HTMLDivElement | null>(
      null,
    );

  const mapContainerRef =
    useRef<HTMLDivElement | null>(
      null,
    );

  const mapRef =
    useRef<google.maps.Map | null>(
      null,
    );

  const markersRef =
    useRef<GoogleMarkerRecord[]>(
      [],
    );

  const infoWindowRef =
    useRef<
      google.maps.InfoWindow | null
    >(null);

  const operatorLocationMarkerRef =
    useRef<
      google.maps.marker.AdvancedMarkerElement | null
    >(null);

  const [incidents, setIncidents] =
    useState<SocIncidentView[]>([]);

  const [
    selectedIncidentId,
    setSelectedIncidentId,
  ] = useState<string | null>(
    null,
  );

  const [loading, setLoading] =
    useState(true);

  const [
    mapInitialized,
    setMapInitialized,
  ] = useState(false);

  const [
    basemapLoaded,
    setBasemapLoaded,
  ] = useState(false);

  const [
    mapUnavailable,
    setMapUnavailable,
  ] = useState(false);

  const [message, setMessage] =
    useState<string | null>(null);

  const [
    hasSuccessfulLoad,
    setHasSuccessfulLoad,
  ] = useState(false);

  const [mapMode, setMapMode] =
    useState<GoogleMapMode>(
      'ROADMAP',
    );

  const [
    styleSwitching,
    setStyleSwitching,
  ] = useState(false);

  const [
    locatingOperator,
    setLocatingOperator,
  ] = useState(false);

  const [
    operatorLocationStatus,
    setOperatorLocationStatus,
  ] = useState<string | null>(
    null,
  );

  const orderedIncidents =
    useMemo(
      () =>
        orderIncidents(
          incidents,
        ),
      [incidents],
    );

  const locatedIncidents =
    useMemo(
      () =>
        orderedIncidents.filter(
          (incident) =>
            Boolean(
              incident.location,
            ),
        ),
      [orderedIncidents],
    );

  const withoutLocation =
    useMemo(
      () =>
        orderedIncidents.filter(
          (incident) =>
            !incident.location,
        ),
      [orderedIncidents],
    );

  const selectedIncident =
    useMemo(
      () =>
        orderedIncidents.find(
          (incident) =>
            incident.id ===
            selectedIncidentId,
        ) ??
        null,
      [
        orderedIncidents,
        selectedIncidentId,
      ],
    );

  async function loadIncidents() {
    const loaded =
      await fetchIncidents(
        accessTokenForTesting,
      );

    const ordered =
      orderIncidents(
        loaded,
      );

    setIncidents(ordered);
    setHasSuccessfulLoad(true);

    setSelectedIncidentId(
      (current) => {
        if (
          current &&
          ordered.some(
            (incident) =>
              incident.id === current,
          )
        ) {
          return current;
        }

        return (
          ordered.find(
            (incident) =>
              incident.location,
          )?.id ??
          ordered[0]?.id ??
          null
        );
      },
    );
  }

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const loaded =
          await fetchIncidents(
        accessTokenForTesting,
      );

        if (!active) {
          return;
        }

        const ordered =
          orderIncidents(
            loaded,
          );

        setIncidents(ordered);
        setHasSuccessfulLoad(true);

        setSelectedIncidentId(
          ordered.find(
            (incident) =>
              incident.location,
          )?.id ??
          ordered[0]?.id ??
          null,
        );
      } catch {
        if (active) {
          setMessage(
            'The operational incident data could not be loaded.',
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
  ]);

  useEffect(() => {
    if (
      disableInteractiveMapForTesting ||
      !mapContainerRef.current
    ) {
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      let cancelled = false;

      queueMicrotask(() => {
        if (!cancelled) {
          setMapUnavailable(true);
          setMessage(
            'The Google Maps configuration is unavailable. Persisted incident records remain accessible below.',
          );
        }
      });

      return () => {
        cancelled = true;
      };
    }

    let active = true;
    let map:
      google.maps.Map | null =
      null;

    void (async () => {
      try {
        configureGoogleLoader();

        await Promise.all([
          importLibrary('maps'),
          importLibrary('marker'),
        ]);

        if (
          !active ||
          !mapContainerRef.current
        ) {
          return;
        }

        map =
          new google.maps.Map(
            mapContainerRef.current,
            {
              center:
                DEFAULT_CENTER,
              zoom:
                DEFAULT_MAP_ZOOM,
              mapId:
                'DEMO_MAP_ID',
              mapTypeId:
                'roadmap',
              mapTypeControl:
                false,
              fullscreenControl:
                true,
              streetViewControl:
                false,
              zoomControl:
                true,
              rotateControl:
                true,
              scaleControl:
                true,
              gestureHandling:
                'greedy',
              clickableIcons:
                true,
              keyboardShortcuts:
                true,
            },
          );

        mapRef.current = map;

        infoWindowRef.current =
          new google.maps.InfoWindow();

        setMapInitialized(true);
        setMapUnavailable(false);

        google.maps.event
          .addListenerOnce(
            map,
            'idle',
            () => {
              if (active) {
                setBasemapLoaded(
                  true,
                );
              }
            },
          );
      } catch {
        if (active) {
          setMapUnavailable(true);
          setMessage(
            'The Google Maps basemap could not be loaded. Persisted incident records remain accessible below.',
          );
        }
      }
    })();

    return () => {
      active = false;

      infoWindowRef.current
        ?.close();

      infoWindowRef.current =
        null;

      markersRef.current.forEach(
        ({ marker }) => {
          marker.map = null;
        },
      );

      markersRef.current = [];

      if (
        operatorLocationMarkerRef.current
      ) {
        operatorLocationMarkerRef.current.map =
          null;

        operatorLocationMarkerRef.current =
          null;
      }

      if (map) {
        cancelGoogleMapCameraAnimation(
          map,
        );

        google.maps.event
          .clearInstanceListeners(
            map,
          );
      }

      mapRef.current = null;
    };
  }, [
    disableInteractiveMapForTesting,
  ]);

  useEffect(() => {
    const map =
      mapRef.current;

    if (
      !map ||
      !mapInitialized
    ) {
      return;
    }

    markersRef.current.forEach(
      ({ marker }) => {
        marker.map = null;
      },
    );

    markersRef.current = [];

    const mapped:
      SocIncidentView[] = [];

    for (
      const incident
      of locatedIncidents
    ) {
      if (!incident.location) {
        continue;
      }

      const location =
        incident.location;

      const markerElement =
        document.createElement(
          'button',
        );

      markerElement.type =
        'button';

      markerElement.className =
        `soc-map-marker soc-google-map-marker soc-map-marker--${incident.status.toLowerCase()}`;

      markerElement.dataset.incidentId =
        incident.id;

      markerElement.setAttribute(
        'aria-label',
        `SOS incident ${incident.id}, ${incidentStatusLabel(incident.status)}`,
      );

      markerElement.title =
        `SOS — ${incidentStatusLabel(incident.status)}`;

      const marker =
        new google.maps.marker
          .AdvancedMarkerElement({
            map,
            position: {
              lat:
                location.latitude,
              lng:
                location.longitude,
            },
            title:
              `SOS — ${incidentStatusLabel(incident.status)}`,
            gmpClickable:
              true,
            zIndex: 1000,
            anchorLeft:
              '-50%',
            anchorTop:
              '-50%',
          });

      marker.append(
        markerElement,
      );

      const openIncident =
        () => {
          setSelectedIncidentId(
            incident.id,
          );

          const currentZoom =
            map.getZoom() ??
            INCIDENT_FOCUS_ZOOM;

          animateGoogleMapCamera(
            map,
            {
              lat:
                location.latitude,
              lng:
                location.longitude,
            },
            Math.max(
              currentZoom,
              INCIDENT_FOCUS_ZOOM,
            ),
          );

          const popupContent =
            document.createElement(
              'div',
            );

          popupContent.className =
            'soc-map-popup soc-google-map-popup';

          const popupTitle =
            document.createElement(
              'strong',
            );

          popupTitle.textContent =
            'SOS incident';

          const popupStatus =
            document.createElement(
              'span',
            );

          popupStatus.className =
            `incident-status incident-status--${incident.status.toLowerCase()}`;

          popupStatus.textContent =
            incidentStatusLabel(
              incident.status,
            );

          const popupTime =
            document.createElement(
              'span',
            );

          popupTime.className =
            'soc-google-map-popup__meta';

          popupTime.textContent =
            `Reported ${formatDateTime(incident.createdAt)}`;

          const popupLocation =
            document.createElement(
              'span',
            );

          popupLocation.className =
            'soc-google-map-popup__meta';

          popupLocation.textContent =
            `Persisted snapshot ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;

          const popupLink =
            document.createElement(
              'a',
            );

          popupLink.href =
            incidentDetailHrefForTesting ??
            `/soc/incidents/${incident.id}?from=map`;

          popupLink.className =
            'soc-google-map-popup__link';

          popupLink.textContent =
            'Open incident detail';

          popupContent.append(
            popupTitle,
            popupStatus,
            popupTime,
            popupLocation,
            popupLink,
          );

          const infoWindow =
            infoWindowRef.current;

          if (infoWindow) {
            infoWindow.close();
            infoWindow.setContent(
              popupContent,
            );

            infoWindow.open({
              map,
              anchor: marker,
              shouldFocus: false,
            });
          }
        };

      markerElement.addEventListener(
        'click',
        openIncident,
      );

      markersRef.current.push({
        marker,
        element:
          markerElement,
        incidentId:
          incident.id,
      });

      mapped.push(
        incident,
      );
    }

    fitGoogleMapToIncidents(
      map,
      mapped,
      false,
    );
  }, [
    incidentDetailHrefForTesting,
    locatedIncidents,
    mapInitialized,
  ]);

  useEffect(() => {
    markersRef.current.forEach(
      ({
        element,
        incidentId,
      }) => {
        element.classList.toggle(
          'soc-map-marker--selected',
          incidentId ===
            selectedIncidentId,
        );
      },
    );
  }, [
    locatedIncidents,
    mapInitialized,
    selectedIncidentId,
  ]);

  function focusIncident(
    incident: SocIncidentView,
  ) {
    setSelectedIncidentId(
      incident.id,
    );

    if (
      !incident.location ||
      !mapRef.current
    ) {
      return;
    }

    const map =
      mapRef.current;

    const mapStage =
      mapStageRef.current;

    if (mapStage) {
      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia(
          '(prefers-reduced-motion: reduce)',
        ).matches;

      mapStage.scrollIntoView({
        behavior:
          reduceMotion
            ? 'auto'
            : 'smooth',
        block: 'start',
      });
    }

    const currentZoom =
      map.getZoom() ??
      INCIDENT_FOCUS_ZOOM;

    animateGoogleMapCamera(
      map,
      {
        lat:
          incident.location.latitude,
        lng:
          incident.location.longitude,
      },
      Math.max(
        currentZoom,
        INCIDENT_FOCUS_ZOOM,
      ),
    );
  }

  function focusOperatorLocation() {
    const map =
      mapRef.current;

    if (!map) {
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation
    ) {
      setOperatorLocationStatus(
        'Browser geolocation is unavailable on this device.',
      );
      return;
    }

    setLocatingOperator(true);
    setOperatorLocationStatus(
      'Requesting this device location…',
    );

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat:
            position.coords.latitude,
          lng:
            position.coords.longitude,
        };

        let marker =
          operatorLocationMarkerRef.current;

        if (!marker) {
          const markerElement =
            document.createElement(
              'div',
            );

          markerElement.className =
            'soc-google-operator-location';

          markerElement.setAttribute(
            'aria-label',
            'Operator device location',
          );

          marker =
            new google.maps.marker
              .AdvancedMarkerElement({
                map,
                position:
                  location,
                title:
                  'Your current device location',
                gmpClickable:
                  false,
                zIndex: 100,
              });

          marker.append(
            markerElement,
          );

          operatorLocationMarkerRef.current =
            marker;
        } else {
          marker.map = map;
          marker.position =
            location;
        }

        infoWindowRef.current
          ?.close();

        const currentZoom =
          map.getZoom() ??
          OPERATOR_LOCATION_ZOOM;

        animateGoogleMapCamera(
          map,
          location,
          Math.max(
            currentZoom,
            OPERATOR_LOCATION_ZOOM,
          ),
        );

        setLocatingOperator(false);
        setOperatorLocationStatus(
          'Showing this device location for map navigation only. The platform does not store or continuously track this operator location.',
        );
      },
      (error) => {
        setLocatingOperator(false);

        if (
          error.code ===
          error.PERMISSION_DENIED
        ) {
          setOperatorLocationStatus(
            'Location permission was denied. Incident-map functions remain available.',
          );
          return;
        }

        if (
          error.code ===
          error.TIMEOUT
        ) {
          setOperatorLocationStatus(
            'The device location request timed out. You can try again.',
          );
          return;
        }

        setOperatorLocationStatus(
          'The device location could not be determined. Incident-map functions remain available.',
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  }

  function fitAllIncidents() {
    const map =
      mapRef.current;

    if (!map) {
      return;
    }

    fitGoogleMapToIncidents(
      map,
      locatedIncidents,
      true,
    );
  }

  function applyMapMode(
    nextMode: GoogleMapMode,
  ) {
    const map =
      mapRef.current;

    if (
      !map ||
      styleSwitching ||
      nextMode === mapMode
    ) {
      return;
    }

    const option =
      GOOGLE_MAP_MODE_OPTIONS.find(
        (candidate) =>
          candidate.id ===
          nextMode,
      );

    if (!option) {
      return;
    }

    setMapMode(nextMode);
    setStyleSwitching(true);
    setBasemapLoaded(false);

    google.maps.event
      .addListenerOnce(
        map,
        'tilesloaded',
        () => {
          setBasemapLoaded(true);
          setStyleSwitching(
            false,
          );
        },
      );

    map.setMapTypeId(
      option.mapTypeId,
    );
  }

  async function refresh() {
    setLoading(true);
    setMessage(null);

    try {
      await loadIncidents();
    } catch {
      setMessage(
        'The operational incident data could not be refreshed.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      className="soc-operational-map"
      aria-labelledby="soc-google-map-title"
      aria-busy={loading}
    >
      <div className="soc-operational-map__heading">
        <div>
          <span className="app-page__eyebrow">
            Safety Operations Center
          </span>

          <h1 id="soc-google-map-title">
            Operational incident map
          </h1>

          <p>
            Review the latest location
            snapshot stored with each SOS
            incident. Marker position is not
            live tourist or responder
            tracking.
          </p>

        </div>

        <button
          type="button"
          className="button button--secondary"
          onClick={() => {
            void refresh();
          }}
          disabled={loading}
          {...FIREFOX_BUTTON_STATE_ATTRIBUTES}
        >
          {loading
            ? 'Refreshing…'
            : 'Refresh incidents'}
        </button>
      </div>

      {message ? (
        <div
          className="sos-message sos-message--error"
          role="alert"
        >
          {message}
        </div>
      ) : null}

      {operatorLocationStatus ? (
        <div
          className="soc-google-map-location-status"
          role="status"
        >
          {operatorLocationStatus}
        </div>
      ) : null}

      {hasSuccessfulLoad ? (
        <div
          className="soc-map-summary"
          aria-label="Incident map summary"
        >
          <div>
            <span>
              Persisted incidents
            </span>
            <strong>
              {orderedIncidents.length}
            </strong>
          </div>

          <div>
            <span>
              With location snapshot
            </span>
            <strong>
              {locatedIncidents.length}
            </strong>
          </div>

          <div>
            <span>
              Without location snapshot
            </span>
            <strong>
              {withoutLocation.length}
            </strong>
          </div>
        </div>
      ) : null}

      <div
        className="soc-map-legend"
        aria-label="Incident lifecycle marker legend"
      >
        <strong>Marker status</strong>

        <ul>
          {legendStatuses.map(
            (status) => (
              <li key={status}>
                <span
                  className={`soc-map-legend__dot soc-map-marker--${status.toLowerCase()}`}
                  aria-hidden="true"
                />

                <span>
                  {incidentStatusLabel(
                    status,
                  )}
                </span>
              </li>
            ),
          )}
        </ul>
      </div>

      <div className="soc-map-layout">
        <div
          ref={mapStageRef}
          className="soc-map-stage"
        >
          <div
            className="soc-map-toolbar"
            aria-label="Operational map controls"
          >
            <div
              className="soc-map-mode-switcher"
              role="group"
              aria-label="Google map view"
            >
              {GOOGLE_MAP_MODE_OPTIONS.map(
                (option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={
                      mapMode ===
                      option.id
                        ? 'soc-map-mode-button soc-map-mode-button--active'
                        : 'soc-map-mode-button'
                    }
                    aria-pressed={
                      mapMode ===
                      option.id
                    }
                    disabled={
                      !mapInitialized ||
                      styleSwitching
                    }
                    {...FIREFOX_BUTTON_STATE_ATTRIBUTES}
                    onClick={() => {
                      applyMapMode(
                        option.id,
                      );
                    }}
                  >
                    {option.label}
                  </button>
                ),
              )}
            </div>

            <div className="soc-google-map-actions">
              <button
                type="button"
                className="soc-map-fit-button"
                onClick={
                  focusOperatorLocation
                }
                disabled={
                  !mapInitialized ||
                  locatingOperator
                }
                title="Use this browser's device location once for map navigation. The platform does not store or continuously track it."
                {...FIREFOX_BUTTON_STATE_ATTRIBUTES}
              >
                {locatingOperator
                  ? 'Locating…'
                  : 'My location'}
              </button>

              <button
                type="button"
                className="soc-map-fit-button"
                onClick={
                  fitAllIncidents
                }
                disabled={
                  !mapInitialized ||
                  locatedIncidents.length ===
                    0
                }
                {...FIREFOX_BUTTON_STATE_ATTRIBUTES}
              >
                Fit all incidents
              </button>
            </div>
          </div>

          {disableInteractiveMapForTesting ? (
            <div
              className="soc-map-placeholder"
              data-testid="soc-map-test-placeholder"
            >
              Interactive basemap disabled
              in this browser test
              harness.
            </div>
          ) : (
            <div
              ref={mapContainerRef}
              className="soc-map-canvas"
              role="region"
              aria-label="Interactive Google operational incident map"
            />
          )}

          {!disableInteractiveMapForTesting &&
          !basemapLoaded &&
          !mapUnavailable ? (
            <div
              className="soc-map-loading"
              role="status"
            >
              {styleSwitching
                ? 'Switching Google map view…'
                : 'Loading Google Maps basemap…'}{' '}
              Incident records remain
              available while the background
              map finishes loading.
            </div>
          ) : null}

          {mapUnavailable ? (
            <div
              className="soc-map-unavailable"
              role="status"
            >
              <strong>
                Basemap unavailable
              </strong>
              <p>
                Incident records remain
                available in the accessible
                list. Basemap availability
                must not be interpreted as a
                safety condition.
              </p>
            </div>
          ) : null}
        </div>

        <aside
          className="soc-map-selection"
          aria-labelledby="soc-google-map-selection-title"
        >
          <span className="app-page__eyebrow">
            Selected record
          </span>

          <h2 id="soc-google-map-selection-title">
            Incident snapshot
          </h2>

          {selectedIncident ? (
            <>
              <span
                className={`incident-status incident-status--${selectedIncident.status.toLowerCase()}`}
              >
                {incidentStatusLabel(
                  selectedIncident.status,
                )}
              </span>

              <dl className="incident-facts incident-facts--soc">
                <div>
                  <dt>Incident ID</dt>
                  <dd>
                    {selectedIncident.id}
                  </dd>
                </div>

                <div>
                  <dt>Reported at</dt>
                  <dd>
                    {formatDateTime(
                      selectedIncident
                        .createdAt,
                    )}
                  </dd>
                </div>

                <div>
                  <dt>
                    Location snapshot
                  </dt>
                  <dd>
                    {selectedIncident.location
                      ? `${selectedIncident.location.latitude.toFixed(5)}, ${selectedIncident.location.longitude.toFixed(5)}`
                      : 'No location snapshot available'}
                  </dd>
                </div>

                {selectedIncident.location ? (
                  <div>
                    <dt>
                      Snapshot captured
                    </dt>
                    <dd>
                      {formatDateTime(
                        selectedIncident
                          .location
                          .capturedAt,
                      )}
                    </dd>
                  </div>
                ) : null}

                {selectedIncident.assignment ? (
                  <div>
                    <dt>
                      Assigned responder
                    </dt>
                    <dd>
                      {
                        selectedIncident
                          .assignment
                          .responderUserId
                      }
                    </dd>
                  </div>
                ) : null}
              </dl>

              <Link
                href={
                  incidentDetailHrefForTesting ??
                  `/soc/incidents/${selectedIncident.id}?from=map`
                }
                className="button button--secondary"
              >
                Open incident detail
              </Link>
            </>
          ) : hasSuccessfulLoad ? (
            <p>
              No persisted incident is
              available for selection.
            </p>
          ) : (
            <p>
              Incident selection is unavailable
              until operational records load
              successfully.
            </p>
          )}

          <p className="soc-map-selection__notice">
            This view represents persisted
            platform data. It does not prove
            external-agency dispatch,
            physical responder arrival,
            continuous device tracking, or
            real-world safety.
          </p>
        </aside>
      </div>

      <section
        className="soc-map-records"
        aria-labelledby="soc-google-map-records-title"
      >
        <div>
          <span className="app-page__eyebrow">
            Accessible operational records
          </span>

          <h2 id="soc-google-map-records-title">
            Incident snapshots
          </h2>

          <p>
            Every persisted incident remains
            available here even when its
            location cannot be plotted.
          </p>
        </div>

        {hasSuccessfulLoad &&
        orderedIncidents.length ===
          0 &&
        !loading ? (
          <div className="soc-queue-empty">
            <strong>
              No persisted SOS incidents
            </strong>
            <p>
              An empty platform view is not a
              claim that no real-world
              emergency or hazard exists.
            </p>
          </div>
        ) : null}

        {orderedIncidents.length > 0 ? (
          <div className="soc-map-record-list">
            {orderedIncidents.map(
              (incident) => (
                <article
                  key={incident.id}
                  className={
                    selectedIncidentId ===
                    incident.id
                      ? 'soc-map-record soc-map-record--selected'
                      : 'soc-map-record'
                  }
                >
                  <div className="soc-map-record__heading">
                    <div>
                      <span
                        className={`incident-status incident-status--${incident.status.toLowerCase()}`}
                      >
                        {incidentStatusLabel(
                          incident.status,
                        )}
                      </span>

                      <strong>
                        SOS incident
                      </strong>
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

                  <p className="soc-map-record__id">
                    {incident.id}
                  </p>

                  <p>
                    {incident.location
                      ? `${incident.location.latitude.toFixed(5)}, ${incident.location.longitude.toFixed(5)} · ${incident.location.source === 'SOS_SUBMISSION' ? 'Fresh SOS location' : 'Latest saved location'}`
                      : 'No location snapshot available — incident remains operationally visible.'}
                  </p>

                  <div className="soc-map-record__actions">
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={() => {
                        focusIncident(
                          incident,
                        );
                      }}
                    >
                      {incident.location
                        ? 'Focus on map'
                        : 'Select record'}
                    </button>

                    <Link
                      href={
                        incidentDetailHrefForTesting ??
                        `/soc/incidents/${incident.id}?from=map`
                      }
                      className="button button--secondary"
                    >
                      Open detail
                    </Link>
                  </div>
                </article>
              ),
            )}
          </div>
        ) : null}
      </section>

      <p className="soc-operational-map__integrity-note">
        The basemap provides geographic
        context only. Incident locations are
        persisted snapshots and may be
        missing, stale, approximate, or
        unavailable. Missing markers or map
        coverage must never be interpreted as
        a safe condition.
      </p>
    </section>
  );
}
