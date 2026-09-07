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

export interface IncidentAssignmentView {
  responderUserId: string;
  assignedAt: string;
}

export type IncidentLifecycleAction =
  | 'ACKNOWLEDGE'
  | 'TRIAGE'
  | 'ASSIGN'
  | 'START_RESPONSE'
  | 'RESOLVE'
  | 'CLOSE';

export interface IncidentStatusEventView {
  id: string;
  actorUserId: string;
  previousStatus: IncidentStatus | null;
  newStatus: IncidentStatus;
  note: string | null;
  createdAt: string;
}

export interface SocIncidentView
  extends IncidentView {
  touristUserId: string;
  assignment:
    | IncidentAssignmentView
    | null;
  resolvedAt: string | null;
  closedAt: string | null;
  allowedNextActions:
    IncidentLifecycleAction[];
}

export interface SocIncidentDetailView
  extends SocIncidentView {
  timeline: IncidentStatusEventView[];
}

export interface SocResponderOptionView {
  userId: string;
}

export interface IncidentTransitionResultView {
  changed: boolean;
  incident: SocIncidentView;
}

export type IncidentAcknowledgementResultView =
  IncidentTransitionResultView;
