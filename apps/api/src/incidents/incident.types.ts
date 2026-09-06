import type {
  IncidentLocationSource,
  IncidentStatus,
  IncidentType,
} from './incident.enums';

export interface IncidentLocationView {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
  source: IncidentLocationSource;
}

export interface IncidentAcknowledgementView {
  acknowledgedAt: string;
  acknowledgedByUserId: string;
}

export interface IncidentView {
  id: string;
  clientRequestId: string;
  incidentType: IncidentType;
  status: IncidentStatus;
  location: IncidentLocationView | null;
  acknowledgement:
    | IncidentAcknowledgementView
    | null;
  createdAt: string;
  updatedAt: string;
}

export interface SosSubmissionView {
  created: boolean;
  incident: IncidentView;
}

export interface SocIncidentView
  extends IncidentView {
  touristUserId: string;
}

export interface IncidentAcknowledgementResultView {
  changed: boolean;
  incident: SocIncidentView;
}
