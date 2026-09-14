import type {
  IncidentPriority,
  IncidentPriorityEventType,
  IncidentPrioritySignalView,
} from '@/lib/api/incidents';

export const INCIDENT_PRIORITY_OPTIONS:
  IncidentPriority[] = [
    'CRITICAL',
    'HIGH',
    'MEDIUM',
    'STANDARD',
    'UNKNOWN',
  ];

export function incidentPriorityLabel(
  priority: IncidentPriority,
): string {
  switch (priority) {
    case 'CRITICAL':
      return 'Critical';
    case 'HIGH':
      return 'High';
    case 'MEDIUM':
      return 'Medium';
    case 'STANDARD':
      return 'Standard';
    case 'UNKNOWN':
      return 'Unknown';
  }
}

export function incidentPriorityRank(
  priority: IncidentPriority,
): number {
  switch (priority) {
    case 'CRITICAL':
      return 0;
    case 'HIGH':
      return 1;
    case 'MEDIUM':
      return 2;
    case 'STANDARD':
      return 3;
    case 'UNKNOWN':
      return 4;
  }
}

export function incidentPriorityEventLabel(
  eventType: IncidentPriorityEventType,
): string {
  switch (eventType) {
    case 'EVALUATED':
      return 'Automatic evaluation';
    case 'OVERRIDE_SET':
      return 'Operator override set';
    case 'OVERRIDE_CLEARED':
      return 'Operator override cleared';
  }
}

export function incidentPriorityTriggerLabel(
  trigger:
    | 'SOS_CREATED'
    | 'RISK_ZONE_CHANGED'
    | 'OPERATOR_OVERRIDE'
    | 'OVERRIDE_CLEARED'
    | 'MANUAL_RECALCULATION',
): string {
  switch (trigger) {
    case 'SOS_CREATED':
      return 'SOS created';
    case 'RISK_ZONE_CHANGED':
      return 'Risk-zone change';
    case 'OPERATOR_OVERRIDE':
      return 'Operator override';
    case 'OVERRIDE_CLEARED':
      return 'Override cleared';
    case 'MANUAL_RECALCULATION':
      return 'Manual recalculation';
  }
}

export function incidentPrioritySignalText(
  signal: IncidentPrioritySignalView,
): string {
  if (
    typeof signal.message === 'string' &&
    signal.message.trim()
  ) {
    return signal.message;
  }

  if (
    typeof signal.code === 'string' &&
    signal.code.trim()
  ) {
    return signal.code;
  }

  return 'Operational review signal recorded.';
}
