import type {
  UserRole,
} from '../accounts/account.enums';
import type {
  RiskZoneSeverity,
} from '../geography/geography.enums';
import type {
  IncidentAttachmentMediaType,
  IncidentMessageType,
} from './incident-message.enums';
import type {
  IncidentLocationSource,
  IncidentPriority,
  IncidentPriorityEventType,
  IncidentPriorityTrigger,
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

export interface IncidentPriorityReasonView {
  code: string;
  message: string;
  riskZoneId: string | null;
  riskZoneName: string | null;
  riskZoneSeverity:
    RiskZoneSeverity | null;
}

export type IncidentPrioritySignalView =
  Record<string, unknown>;

export interface IncidentPriorityOverrideView {
  priority: IncidentPriority;
  reason: string;
  overriddenByUserId: string;
  overriddenAt: string;
}

export interface IncidentPriorityView {
  computedPriority: IncidentPriority;
  effectivePriority: IncidentPriority;
  reasons: IncidentPriorityReasonView[];
  signals: IncidentPrioritySignalView[];
  rulesetVersion: string | null;
  evaluatedAt: string | null;
  override: IncidentPriorityOverrideView | null;
}

export interface IncidentPriorityEventView {
  id: string;
  eventType: IncidentPriorityEventType;
  trigger: IncidentPriorityTrigger;
  actorUserId: string | null;
  computedPriority: IncidentPriority;
  effectivePriority: IncidentPriority;
  reasons: IncidentPriorityReasonView[];
  signals: IncidentPrioritySignalView[];
  rulesetVersion: string | null;
  overridePriority: IncidentPriority | null;
  actionReason: string | null;
  createdAt: string;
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
  priority: IncidentPriorityView;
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
  priorityHistory:
    IncidentPriorityEventView[];
}

export interface SocResponderOptionView {
  userId: string;
}

export interface IncidentTransitionResultView {
  changed: boolean;
  incident: SocIncidentView;
}

export interface IncidentPriorityOverrideResultView {
  changed: boolean;
  incident: SocIncidentView;
}

export type IncidentAcknowledgementResultView =
  IncidentTransitionResultView;

export interface IncidentAttachmentView {
  id: string;
  mediaType: IncidentAttachmentMediaType;
  mimeType: string;
  sizeBytes: string;
  durationMs: number | null;
  createdAt: string;
}

export interface IncidentMessageView {
  id: string;
  incidentId: string;
  senderUserId: string;
  senderRole: UserRole;
  clientMessageId: string | null;
  type: IncidentMessageType;
  textContent: string | null;
  attachment: IncidentAttachmentView | null;
  createdAt: string;
}

export interface IncidentMessageHistoryView {
  messages: IncidentMessageView[];
  nextCursor: string | null;
}

export interface CreateIncidentMessageResultView {
  created: boolean;
  message: IncidentMessageView;
}

export interface IncidentVoicePlaybackView {
  url: string;
  expiresAt: string;
}
