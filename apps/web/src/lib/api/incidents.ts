import { apiRequest } from './client';

export type IncidentType = 'SOS';

export type IncidentStatus =
  | 'REPORTED'
  | 'ACKNOWLEDGED'
  | 'TRIAGED'
  | 'ASSIGNED'
  | 'RESPONDING'
  | 'RESOLVED'
  | 'CLOSED';

export type IncidentLocationSource =
  | 'SOS_SUBMISSION'
  | 'CURRENT_LOCATION';

export type IncidentLifecycleAction =
  | 'ACKNOWLEDGE'
  | 'TRIAGE'
  | 'ASSIGN'
  | 'START_RESPONSE'
  | 'RESOLVE'
  | 'CLOSE';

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

export type TouristResponderStatus =
  | 'ASSIGNED'
  | 'RESPONDING'
  | 'COMPLETED';

export interface IncidentView {
  id: string;
  clientRequestId: string;
  incidentType: IncidentType;
  status: IncidentStatus;
  responderStatus:
    | TouristResponderStatus
    | null;
  location: IncidentLocationView | null;
  acknowledgement:
    | IncidentAcknowledgementView
    | null;
  feedbackSubmitted: boolean;
  feedbackDismissed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentAssignmentView {
  responderUserId: string;
  assignedAt: string;
}

export type IncidentPriority =
  | 'CRITICAL'
  | 'HIGH'
  | 'MEDIUM'
  | 'STANDARD'
  | 'UNKNOWN';

export type IncidentPriorityEventType =
  | 'EVALUATED'
  | 'OVERRIDE_SET'
  | 'OVERRIDE_CLEARED';

export type IncidentPriorityTrigger =
  | 'SOS_CREATED'
  | 'RISK_ZONE_CHANGED'
  | 'OPERATOR_OVERRIDE'
  | 'OVERRIDE_CLEARED'
  | 'MANUAL_RECALCULATION';

export type RiskZoneSeverity =
  | 'LOW'
  | 'MODERATE'
  | 'HIGH'
  | 'EXTREME';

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
  override:
    IncidentPriorityOverrideView | null;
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

export type SocIncidentView = Omit<
  IncidentView,
  | 'feedbackSubmitted'
  | 'feedbackDismissed'
> & {
  touristUserId: string;
  priority: IncidentPriorityView;
  assignment:
    | IncidentAssignmentView
    | null;
  resolvedAt: string | null;
  closedAt: string | null;
  allowedNextActions:
    IncidentLifecycleAction[];
};

export interface IncidentStatusEventView {
  id: string;
  actorUserId: string;
  previousStatus:
    | IncidentStatus
    | null;
  newStatus: IncidentStatus;
  note: string | null;
  createdAt: string;
}

export type ResponderAvailability =
  | 'AVAILABLE'
  | 'UNAVAILABLE';

export type ResponderAssignmentState =
  | 'ASSIGNED'
  | 'RESPONDING'
  | 'COMPLETED'
  | 'REASSIGNED';

export type SocResponderOperationalState =
  | ResponderAvailability
  | 'ASSIGNED'
  | 'RESPONDING';

export interface SocResponderAssignmentHistoryView {
  id: string;
  responderUserId: string;
  assignedByUserId: string;
  state: ResponderAssignmentState;
  assignmentNote: string | null;
  assignedAt: string;
  respondingAt: string | null;
  respondingByUserId: string | null;
  respondingNote: string | null;
  completedAt: string | null;
  completedByUserId: string | null;
  completionNote: string | null;
  reassignedAt: string | null;
  reassignedByUserId: string | null;
  reassignmentNote: string | null;
}

export interface IncidentFeedbackView {
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface SocIncidentDetailView
  extends SocIncidentView {
  feedback: IncidentFeedbackView | null;
  timeline: IncidentStatusEventView[];
  priorityHistory:
    IncidentPriorityEventView[];
  assignmentHistory:
    SocResponderAssignmentHistoryView[];
}

export interface SocResponderOptionView {
  userId: string;
  displayName: string | null;
  teamLabel: string | null;
  availability: ResponderAvailability;
  operationalState:
    SocResponderOperationalState;
  assignable: boolean;
}

export interface SocResponderAvailabilityResultView {
  changed: boolean;
  userId: string;
  availability: ResponderAvailability;
}

export interface SosLocationInput {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
}

export interface CreateSosInput {
  clientRequestId: string;
  location?: SosLocationInput;
}

export interface SosSubmissionView {
  created: boolean;
  incident: IncidentView;
}

export interface IncidentTransitionResultView {
  changed: boolean;
  incident: SocIncidentView;
}

export interface IncidentPriorityOverrideResultView {
  changed: boolean;
  incident: SocIncidentView;
}

export interface UpdateIncidentPriorityOverrideInput {
  priority: IncidentPriority | null;
  reason: string;
}

export type IncidentAcknowledgementResultView =
  IncidentTransitionResultView;

export type IncidentMessageType =
  | 'TEXT'
  | 'VOICE'
  | 'SYSTEM';

export type IncidentAttachmentMediaType =
  | 'VOICE'
  | 'IMAGE'
  | 'VIDEO'
  | 'DOCUMENT';

export type IncidentMessageSenderRole =
  | 'TOURIST'
  | 'SOC_OPERATOR'
  | 'SOC_SUPERVISOR'
  | 'RESPONDER';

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
  senderRole: IncidentMessageSenderRole;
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

export interface CreateIncidentTextMessageInput {
  clientMessageId: string;
  type: 'TEXT';
  text: string;
}

export interface IncidentVoicePlaybackView {
  url: string;
  expiresAt: string;
}

export interface CreateIncidentMessageResultView {
  created: boolean;
  message: IncidentMessageView;
}

export interface ListIncidentMessagesOptions {
  before?: string;
  limit?: number;
}

interface LifecycleNoteInput {
  note: string;
}

interface AssignmentInput
  extends LifecycleNoteInput {
  responderUserId: string;
}

interface ReassignmentInput
  extends AssignmentInput {
  expectedResponderUserId: string;
}

export interface UpdateResponderAvailabilityInput
  extends LifecycleNoteInput {
  availability: ResponderAvailability;
}

export interface SubmitIncidentFeedbackInput {
  rating: number;
  comment?: string;
}

export interface SubmitIncidentFeedbackResultView {
  submitted: true;
}

export interface DismissIncidentFeedbackResultView {
  dismissed: true;
  changed: boolean;
}

export async function submitSos(
  input: CreateSosInput,
  accessToken: string,
): Promise<SosSubmissionView> {
  return apiRequest<SosSubmissionView>(
    '/api/v1/sos',
    {
      method: 'POST',
      accessToken,
      headers: {
        'Content-Type':
          'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function listMyIncidents(
  accessToken: string,
): Promise<IncidentView[]> {
  return apiRequest<IncidentView[]>(
    '/api/v1/incidents/me',
    {
      accessToken,
    },
  );
}

export async function submitIncidentFeedback(
  incidentId: string,
  input: SubmitIncidentFeedbackInput,
  accessToken: string,
): Promise<SubmitIncidentFeedbackResultView> {
  return apiRequest<SubmitIncidentFeedbackResultView>(
    `/api/v1/incidents/${incidentId}/feedback`,
    {
      method: 'POST',
      accessToken,
      headers: {
        'Content-Type':
          'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function dismissIncidentFeedback(
  incidentId: string,
  accessToken: string,
): Promise<DismissIncidentFeedbackResultView> {
  return apiRequest<DismissIncidentFeedbackResultView>(
    `/api/v1/incidents/${incidentId}/feedback/dismiss`,
    {
      method: 'POST',
      accessToken,
    },
  );
}

export async function listIncidentMessages(
  incidentId: string,
  accessToken: string,
  options: ListIncidentMessagesOptions = {},
): Promise<IncidentMessageHistoryView> {
  const searchParams =
    new URLSearchParams();

  if (options.before) {
    searchParams.set(
      'before',
      options.before,
    );
  }

  if (options.limit !== undefined) {
    searchParams.set(
      'limit',
      String(options.limit),
    );
  }

  const query = searchParams.toString();

  return apiRequest<IncidentMessageHistoryView>(
    `/api/v1/incidents/${incidentId}/messages${query ? `?${query}` : ''}`,
    {
      accessToken,
    },
  );
}

export async function createIncidentTextMessage(
  incidentId: string,
  input: CreateIncidentTextMessageInput,
  accessToken: string,
): Promise<CreateIncidentMessageResultView> {
  return apiRequest<CreateIncidentMessageResultView>(
    `/api/v1/incidents/${incidentId}/messages`,
    {
      method: 'POST',
      accessToken,
      headers: {
        'Content-Type':
          'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function createIncidentVoiceMessage(
  incidentId: string,
  clientMessageId: string,
  recording: Blob,
  filename: string,
  accessToken: string,
): Promise<CreateIncidentMessageResultView> {
  const formData = new FormData();

  const canonicalMimeType =
    recording.type
      .split(';', 1)[0]
      ?.trim()
      .toLowerCase();

  const uploadRecording =
    canonicalMimeType &&
    canonicalMimeType !== recording.type
      ? recording.slice(
          0,
          recording.size,
          canonicalMimeType,
        )
      : recording;

  formData.append(
    'clientMessageId',
    clientMessageId,
  );

  formData.append(
    'file',
    uploadRecording,
    filename,
  );

  return apiRequest<CreateIncidentMessageResultView>(
    `/api/v1/incidents/${incidentId}/messages/voice`,
    {
      method: 'POST',
      accessToken,
      body: formData,
    },
  );
}

export async function createIncidentVoicePlayback(
  incidentId: string,
  messageId: string,
  accessToken: string,
): Promise<IncidentVoicePlaybackView> {
  return apiRequest<IncidentVoicePlaybackView>(
    `/api/v1/incidents/${incidentId}/messages/${messageId}/voice-playback`,
    {
      method: 'POST',
      accessToken,
    },
  );
}

export async function listSocIncidents(
  accessToken: string,
): Promise<SocIncidentView[]> {
  return apiRequest<SocIncidentView[]>(
    '/api/v1/soc/incidents',
    {
      accessToken,
    },
  );
}

export async function getSocIncident(
  incidentId: string,
  accessToken: string,
): Promise<SocIncidentDetailView> {
  return apiRequest<SocIncidentDetailView>(
    `/api/v1/soc/incidents/${incidentId}`,
    {
      accessToken,
    },
  );
}

export async function updateSocIncidentPriorityOverride(
  incidentId: string,
  input: UpdateIncidentPriorityOverrideInput,
  accessToken: string,
): Promise<IncidentPriorityOverrideResultView> {
  return apiRequest<IncidentPriorityOverrideResultView>(
    `/api/v1/soc/incidents/${incidentId}/priority-override`,
    {
      method: 'PATCH',
      accessToken,
      headers: {
        'Content-Type':
          'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function listSocResponders(
  accessToken: string,
): Promise<SocResponderOptionView[]> {
  return apiRequest<
    SocResponderOptionView[]
  >(
    '/api/v1/soc/responders',
    {
      accessToken,
    },
  );
}

export async function updateSocResponderAvailability(
  responderUserId: string,
  input: UpdateResponderAvailabilityInput,
  accessToken: string,
): Promise<SocResponderAvailabilityResultView> {
  return apiRequest<
    SocResponderAvailabilityResultView
  >(
    `/api/v1/soc/responders/${responderUserId}/availability`,
    {
      method: 'PATCH',
      accessToken,
      headers: {
        'Content-Type':
          'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function acknowledgeSocIncident(
  incidentId: string,
  accessToken: string,
): Promise<IncidentAcknowledgementResultView> {
  return apiRequest<
    IncidentAcknowledgementResultView
  >(
    `/api/v1/soc/incidents/${incidentId}/acknowledge`,
    {
      method: 'POST',
      accessToken,
    },
  );
}

async function postLifecycleAction(
  incidentId: string,
  actionPath: string,
  input: unknown,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return apiRequest<
    IncidentTransitionResultView
  >(
    `/api/v1/soc/incidents/${incidentId}/${actionPath}`,
    {
      method: 'POST',
      accessToken,
      headers: {
        'Content-Type':
          'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function triageSocIncident(
  incidentId: string,
  input: LifecycleNoteInput,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return postLifecycleAction(
    incidentId,
    'triage',
    input,
    accessToken,
  );
}

export async function assignSocIncident(
  incidentId: string,
  input: AssignmentInput,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return postLifecycleAction(
    incidentId,
    'assign',
    input,
    accessToken,
  );
}

export async function reassignSocIncident(
  incidentId: string,
  input: ReassignmentInput,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return postLifecycleAction(
    incidentId,
    'reassign',
    input,
    accessToken,
  );
}

export async function startSocIncidentResponse(
  incidentId: string,
  input: LifecycleNoteInput,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return postLifecycleAction(
    incidentId,
    'start-response',
    input,
    accessToken,
  );
}

export async function resolveSocIncident(
  incidentId: string,
  input: LifecycleNoteInput,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return postLifecycleAction(
    incidentId,
    'resolve',
    input,
    accessToken,
  );
}

export async function closeSocIncident(
  incidentId: string,
  input: LifecycleNoteInput,
  accessToken: string,
): Promise<IncidentTransitionResultView> {
  return postLifecycleAction(
    incidentId,
    'close',
    input,
    accessToken,
  );
}
