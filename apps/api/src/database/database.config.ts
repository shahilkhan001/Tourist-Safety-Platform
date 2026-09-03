import type { DataSourceOptions } from 'typeorm';
import { CoverageRegion } from '../geography/entities/coverage-region.entity';
import { RiskZone } from '../geography/entities/risk-zone.entity';
import { parsePostgresDatabaseUrl } from './database-url';

type PostgresDataSourceOptions = Extract<
  DataSourceOptions,
  { type: 'postgres' }
>;

export const databaseEntities = [CoverageRegion, RiskZone];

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
