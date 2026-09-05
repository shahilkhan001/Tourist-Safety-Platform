import type {
  RiskZoneCategory,
  RiskZoneSeverity,
} from './geography.enums';

export interface EvaluatePointInput {
  latitude: number;
  longitude: number;
  nearbyRadiusM: number;
  at?: Date;
}

export interface CoverageRegionMatch {
  id: string;
  name: string;
  state: string | null;
  district: string | null;
  coverageType: string;
}

export interface RiskZoneEvaluation {
  id: string;
  coverageRegionId: string;
  name: string;
  description: string | null;
  category: RiskZoneCategory;
  severity: RiskZoneSeverity;
  inside: boolean;
  distanceToBoundaryM: number;
  warningDistanceM: number | null;
  advisoryText: string | null;
  source: string | null;
  sourceReference: string | null;
  isSynthetic: boolean;
  validFrom: string | null;
  validUntil: string | null;
  isValid: boolean;
}

export interface PointGeographyEvaluation {
  point: {
    latitude: number;
    longitude: number;
  };
  evaluatedAt: string;
  coverage: {
    available: boolean;
    regions: CoverageRegionMatch[];
  };
  nearbyZones: RiskZoneEvaluation[];
}
