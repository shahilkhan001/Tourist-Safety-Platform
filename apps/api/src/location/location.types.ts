import type {
  RiskZoneCategory,
  RiskZoneSeverity,
} from '../geography/geography.enums';
import type {
  GeofenceEventType,
  GeofenceState,
  LocationSource,
} from './location.enums';

export interface SubmitCurrentLocationInput {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: Date;
}

export interface CurrentLocationView {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
  receivedAt: string;
  source: LocationSource;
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
  category: RiskZoneCategory;
  severity: RiskZoneSeverity;
  state: GeofenceState;
  previousState: GeofenceState;
  distanceToBoundaryM: number;
  warningDistanceM: number | null;
  advisoryText: string | null;
  isSynthetic: boolean;
}

export interface GeofenceTransitionView {
  type: GeofenceEventType;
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
