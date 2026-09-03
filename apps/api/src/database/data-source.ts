import { join } from 'node:path';
import { loadEnvFile } from 'node:process';
import { DataSource } from 'typeorm';
import { createDatabaseOptions } from './database.config';

if (!process.env.DATABASE_URL) {
  try {
    loadEnvFile('.env');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required for database migrations and database tooling.',
  );
}

const AppDataSource = new DataSource({
  ...createDatabaseOptions(databaseUrl),
  migrations: [
    join(__dirname, 'migrations', '*.ts'),
    join(__dirname, 'migrations', '*.js'),
  ],
  migrationsTableName: 'typeorm_migrations',
});

export default AppDataSource;
