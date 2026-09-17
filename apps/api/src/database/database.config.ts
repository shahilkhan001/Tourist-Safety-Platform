import type { DataSourceOptions } from 'typeorm';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { AccountDeletionRequest } from '../accounts/entities/account-deletion-request.entity';
import { EmergencyContact } from '../accounts/entities/emergency-contact.entity';
import { TouristProfile } from '../accounts/entities/tourist-profile.entity';
import { User } from '../accounts/entities/user.entity';
import { CoverageRegion } from '../geography/entities/coverage-region.entity';
import { RiskZone } from '../geography/entities/risk-zone.entity';
import { IncidentAttachment } from '../incidents/entities/incident-attachment.entity';
import { IncidentFeedback } from '../incidents/entities/incident-feedback.entity';
import { IncidentFeedbackDismissal } from '../incidents/entities/incident-feedback-dismissal.entity';
import { IncidentMessage } from '../incidents/entities/incident-message.entity';
import { IncidentPriorityEvent } from '../incidents/entities/incident-priority-event.entity';
import { Incident } from '../incidents/entities/incident.entity';
import { IncidentStatusEvent } from '../incidents/entities/incident-status-event.entity';
import { CurrentLocation } from '../location/entities/current-location.entity';
import { ResponderAssignment } from '../responders/entities/responder-assignment.entity';
import { ResponderProfile } from '../responders/entities/responder-profile.entity';
import { GeofenceEvent } from '../location/entities/geofence-event.entity';
import { TouristZoneState } from '../location/entities/tourist-zone-state.entity';
import { parsePostgresDatabaseUrl } from './database-url';

type PostgresDataSourceOptions = Extract<
  DataSourceOptions,
  { type: 'postgres' }
>;

export const databaseEntities = [
  AuditLog,
  User,
  TouristProfile,
  EmergencyContact,
  AccountDeletionRequest,
  CoverageRegion,
  RiskZone,
  Incident,
  IncidentStatusEvent,
  IncidentPriorityEvent,
  IncidentMessage,
  IncidentAttachment,
  IncidentFeedback,
  IncidentFeedbackDismissal,
  ResponderProfile,
  ResponderAssignment,
  CurrentLocation,
  TouristZoneState,
  GeofenceEvent,
];

export function createDatabaseOptions(
  databaseUrl: string,
): PostgresDataSourceOptions {
  parsePostgresDatabaseUrl(databaseUrl);

  return {
    type: 'postgres',
    url: databaseUrl,
    installExtensions: false,
    synchronize: false,
    logging: false,
    entities: databaseEntities,
    extra: {
      options: '-c search_path=public,extensions',
    },
  };
}
