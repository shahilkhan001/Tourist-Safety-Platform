import type { UserRole } from '../accounts/account.enums';

export interface RealtimePrincipal {
  userId: string;
  role: UserRole;
  expiresAtEpochSeconds: number;
}

export interface IncidentSubscriptionRequest {
  incidentId: string;
}

export type RealtimeIncidentChangeReason =
  | 'CREATED'
  | 'LIFECYCLE_CHANGED'
  | 'MESSAGE_CREATED'
  | 'PRIORITY_CHANGED'
  | 'ASSIGNMENT_CHANGED';

export interface RealtimeIncidentInvalidation {
  incidentId: string;
  reason: RealtimeIncidentChangeReason;
  occurredAt: string;
}

export interface RealtimeIncidentRecipients {
  touristUserId: string;
  assignedResponderUserId: string | null;
  previousAssignedResponderUserId?:
    string | null;
}

export type IncidentSubscriptionResult =
  | {
      ok: true;
      incidentId: string;
    }
  | {
      ok: false;
      code:
        | 'INVALID_PAYLOAD'
        | 'UNAUTHORIZED'
        | 'FORBIDDEN';
    };
