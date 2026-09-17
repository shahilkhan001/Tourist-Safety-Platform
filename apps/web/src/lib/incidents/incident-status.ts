import type {
  IncidentStatus,
  TouristResponderStatus,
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

export function touristIncidentStatusLabel(
  status: IncidentStatus,
): string {
  switch (status) {
    case 'REPORTED':
      return 'Received';

    case 'ACKNOWLEDGED':
    case 'TRIAGED':
    case 'ASSIGNED':
    case 'RESPONDING':
      return 'In progress';

    case 'RESOLVED':
    case 'CLOSED':
      return 'Completed';
  }
}

export function touristResponderStatusLabel(
  status: TouristResponderStatus,
): string {
  switch (status) {
    case 'ASSIGNED':
      return 'Responder assigned';

    case 'RESPONDING':
      return 'Response in progress';

    case 'COMPLETED':
      return 'Response completed';
  }
}

export function touristIncidentStatusBadgeClass(
  status: IncidentStatus,
): string {
  switch (status) {
    case 'REPORTED':
      return 'incident-status--reported';

    case 'ACKNOWLEDGED':
    case 'TRIAGED':
    case 'ASSIGNED':
    case 'RESPONDING':
      return 'incident-status--acknowledged';

    case 'RESOLVED':
    case 'CLOSED':
      return 'incident-status--closed';
  }
}

export function touristIncidentStatusMessage(
  status: IncidentStatus,
): string {
  switch (status) {
    case 'REPORTED':
      return (
        'Your SOS has been received by the platform.'
      );

    case 'ACKNOWLEDGED':
    case 'TRIAGED':
    case 'ASSIGNED':
    case 'RESPONDING':
      return (
        'Your incident remains active in the Safety ' +
        'Operations workflow. Share important changes ' +
        'from the Dashboard when needed.'
      );

    case 'RESOLVED':
    case 'CLOSED':
      return (
        'This incident has been completed in the platform. ' +
        'Submit a new SOS if you need to report a new ' +
        'urgent safety situation.'
      );
  }
}
