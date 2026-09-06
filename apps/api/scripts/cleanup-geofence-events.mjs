import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from 'node:process';
import pg from 'pg';

const { Client } = pg;

const DEFAULT_RETENTION_DAYS = 30;
const MIN_RETENTION_DAYS = 1;
const MAX_RETENTION_DAYS = 365;
const MILLISECONDS_PER_DAY =
  24 * 60 * 60 * 1000;

const scriptDirectory =
  dirname(fileURLToPath(import.meta.url));

const apiDirectory =
  join(scriptDirectory, '..');

try {
  loadEnvFile(
    join(apiDirectory, '.env'),
  );
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

const databaseUrl =
  process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required for geofence-event retention cleanup.',
  );
}

const rawRetentionDays =
  process.env.GEOFENCE_EVENT_RETENTION_DAYS ??
  String(DEFAULT_RETENTION_DAYS);

const retentionDays =
  Number(rawRetentionDays);

if (
  !Number.isInteger(retentionDays) ||
  retentionDays <
    MIN_RETENTION_DAYS ||
  retentionDays >
    MAX_RETENTION_DAYS
) {
  throw new Error(
    'GEOFENCE_EVENT_RETENTION_DAYS must be an integer from 1 through 365.',
  );
}

const supportedArguments =
  new Set(['--execute']);

const unknownArguments =
  process.argv
    .slice(2)
    .filter(
      (argument) =>
        !supportedArguments.has(argument),
    );

if (unknownArguments.length > 0) {
  throw new Error(
    `Unsupported argument(s): ${unknownArguments.join(', ')}`,
  );
}

const shouldExecute =
  process.argv.includes('--execute');

const cutoff =
  new Date(
    Date.now() -
      retentionDays *
        MILLISECONDS_PER_DAY,
  );

const parsedDatabaseUrl =
  new URL(databaseUrl);

const databaseName =
  decodeURIComponent(
    parsedDatabaseUrl.pathname.replace(
      /^\/+/,
      '',
    ),
  );

const client =
  new Client({
    connectionString: databaseUrl,
  });

await client.connect();

try {
  if (!shouldExecute) {
    const result =
      await client.query(
        `
          SELECT count(*)::integer AS count
          FROM geofence_events
          WHERE created_at < $1::timestamptz
        `,
        [cutoff.toISOString()],
      );

    const candidateCount =
      Number(result.rows[0]?.count ?? 0);

    console.log(
      'Geofence-event retention dry run.',
    );

    console.log(
      `Database: ${databaseName}`,
    );

    console.log(
      `Retention: ${retentionDays} day(s)`,
    );

    console.log(
      `Cutoff: ${cutoff.toISOString()}`,
    );

    console.log(
      `Events eligible for deletion: ${candidateCount}`,
    );

    console.log(
      'No rows were deleted. Use the apply command to execute cleanup.',
    );
  } else {
    await client.query('BEGIN');

    const result =
      await client.query(
        `
          DELETE FROM geofence_events
          WHERE created_at < $1::timestamptz
        `,
        [cutoff.toISOString()],
      );

    await client.query('COMMIT');

    console.log(
      'Geofence-event retention cleanup completed.',
    );

    console.log(
      `Database: ${databaseName}`,
    );

    console.log(
      `Retention: ${retentionDays} day(s)`,
    );

    console.log(
      `Cutoff: ${cutoff.toISOString()}`,
    );

    console.log(
      `Events deleted: ${result.rowCount ?? 0}`,
    );
  }
} catch (error) {
  if (shouldExecute) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Preserve the original cleanup failure.
    }
  }

  throw error;
} finally {
  await client.end();
}
