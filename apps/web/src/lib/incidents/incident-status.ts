import type {
  IncidentStatus,
} from '@/lib/api/incidents';

export function incidentStatusLabel(
  status: IncidentStatus,
): string {
  switch (status) {
    case 'REPORTED':
      return 'Received';
    case 'ACKNOWLEDGED':
      return 'Acknowledged';
    case 'TRIAGED':
      return 'Triaged';
    case 'ASSIGNED':
      return 'Responder assigned';
    case 'RESPONDING':
      return 'Response in progress';
    case 'RESOLVED':
      return 'Resolved';
    case 'CLOSED':
      return 'Closed';
  }
}

export function touristIncidentStatusMessage(
  status: IncidentStatus,
): string {
  switch (status) {
    case 'REPORTED':
      return (
        'SOS received by the platform and awaiting ' +
        'Safety Operations Center acknowledgement.'
      );

    case 'ACKNOWLEDGED':
      return (
        'Acknowledged by the Safety Operations Center. ' +
        'This status does not by itself mean an external ' +
        'responder has been dispatched.'
      );

    case 'TRIAGED':
      return (
        'Safety Operations Center triage has been recorded. ' +
        'This does not by itself confirm responder dispatch.'
      );

    case 'ASSIGNED':
      return (
        'A responder account has been assigned to this ' +
        'incident in the platform. This does not confirm ' +
        'real-world arrival or external-agency dispatch.'
      );

    case 'RESPONDING':
      return (
        'The platform incident is marked as response in ' +
        'progress. This reflects recorded workflow state ' +
        'and does not guarantee real-world responder arrival.'
      );

    case 'RESOLVED':
      return (
        'The Safety Operations Center has marked this ' +
        'incident resolved in the platform. This status ' +
        'does not mean the surrounding area is necessarily safe.'
      );

    case 'CLOSED':
      return (
        'This incident is closed in the platform. If you ' +
        'still need emergency help, contact the appropriate ' +
        'emergency service and submit a new SOS when appropriate.'
      );
  }
}
