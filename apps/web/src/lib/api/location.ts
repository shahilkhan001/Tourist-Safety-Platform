import { apiRequest } from './client';

export type GeofenceState =
  | 'OUTSIDE'
  | 'APPROACHING'
  | 'INSIDE';

export interface TouristLocationInput {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
}

export interface CurrentLocationView {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
  receivedAt: string;
  source: 'BROWSER_GEOLOCATION';
}

export interface LocationCoverageRegionView {
  id: string;
  name: string;
  state: string | null;
  district: string | null;
  coverageType: string;
}

export interface LocationZoneEvaluationView {
  id: string;
  name: string;
  category: string;
  severity:
    | 'LOW'
    | 'MODERATE'
    | 'HIGH'
    | 'EXTREME';
  state: GeofenceState;
  previousState: GeofenceState;
  distanceToBoundaryM: number;
  warningDistanceM: number | null;
  advisoryText: string | null;
  isSynthetic: boolean;
}

export interface GeofenceTransitionView {
  type:
    | 'APPROACH_STARTED'
    | 'ENTERED'
    | 'EXITED'
    | 'WARNING_SENT';
  riskZoneId: string;
  riskZoneName: string;
  fromState: GeofenceState;
  toState: GeofenceState;
  occurredAt: string;
}

export interface GeofenceWarningView {
  type: 'APPROACH' | 'ENTRY';
  riskZoneId: string;
  riskZoneName: string;
  message: string;
}

export interface TouristLocationUpdateView {
  currentLocation: CurrentLocationView;
  coverage: {
    available: boolean;
    regions: LocationCoverageRegionView[];
  };
  overallState: GeofenceState | null;
  zones: LocationZoneEvaluationView[];
  transitions: GeofenceTransitionView[];
  warnings: GeofenceWarningView[];
}

export async function submitTouristLocation(
  input: TouristLocationInput,
  accessToken: string,
): Promise<TouristLocationUpdateView> {
  return apiRequest<TouristLocationUpdateView>(
    '/api/v1/location',
    {
      method: 'POST',
      accessToken,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}
