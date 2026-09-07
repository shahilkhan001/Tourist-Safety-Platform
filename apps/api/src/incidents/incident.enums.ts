export enum IncidentType {
  SOS = 'SOS',
}

export enum IncidentStatus {
  REPORTED = 'REPORTED',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  TRIAGED = 'TRIAGED',
  ASSIGNED = 'ASSIGNED',
  RESPONDING = 'RESPONDING',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

export enum IncidentLocationSource {
  SOS_SUBMISSION = 'SOS_SUBMISSION',
  CURRENT_LOCATION = 'CURRENT_LOCATION',
}
