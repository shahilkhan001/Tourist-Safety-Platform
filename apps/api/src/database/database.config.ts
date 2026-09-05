import type { DataSourceOptions } from 'typeorm';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { AccountDeletionRequest } from '../accounts/entities/account-deletion-request.entity';
import { EmergencyContact } from '../accounts/entities/emergency-contact.entity';
import { TouristProfile } from '../accounts/entities/tourist-profile.entity';
import { User } from '../accounts/entities/user.entity';
import { CoverageRegion } from '../geography/entities/coverage-region.entity';
import { RiskZone } from '../geography/entities/risk-zone.entity';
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
