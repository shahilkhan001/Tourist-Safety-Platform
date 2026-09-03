import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from 'node:process';
import pg from 'pg';

const { Client } = pg;

const COVERAGE_REGION_ID =
  '00000000-0000-4000-8000-000000000201';
const RISK_ZONE_ID =
  '00000000-0000-4000-8000-000000000202';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const apiDirectory = join(scriptDirectory, '..');

if (!process.env.DATABASE_URL) {
  try {
    loadEnvFile(join(apiDirectory, '.env'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required for the development seed.',
  );
}

const parsedUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(
  parsedUrl.pathname.replace(/^\/+/, ''),
);

const allowedLocalHosts = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  '::1',
]);

if (!allowedLocalHosts.has(parsedUrl.hostname)) {
  throw new Error(
    'Refusing to run the Stage 2 synthetic seed against a non-local database.',
  );
}

if (databaseName.endsWith('_test')) {
  throw new Error(
    'Refusing to run the development seed against an E2E test database.',
  );
}

if (process.env.NODE_ENV === 'production') {
  throw new Error(
    'Refusing to run the Stage 2 synthetic seed with NODE_ENV=production.',
  );
}

const shouldClear = process.argv.includes('--clear');

const client = new Client({
  connectionString: databaseUrl,
});

await client.connect();

try {
  await client.query('BEGIN');
  await client.query('SET LOCAL search_path TO public, extensions');

  if (shouldClear) {
    await client.query(
      'DELETE FROM risk_zones WHERE id = $1',
      [RISK_ZONE_ID],
    );

    await client.query(
      'DELETE FROM coverage_regions WHERE id = $1',
      [COVERAGE_REGION_ID],
    );

    await client.query('COMMIT');

    console.log(
      'Stage 2 synthetic development seed removed.',
    );
  } else {
    await client.query(
      `
        INSERT INTO coverage_regions (
          id,
          name,
          state,
          district,
          coverage_type,
          geometry,
          source_metadata,
          source_updated_at,
          is_active
        )
        VALUES (
          $1,
          'Stage 2 Synthetic Coverage',
          NULL,
          NULL,
          'SYNTHETIC_DEVELOPMENT',
          ST_GeomFromText(
            'POLYGON((0 0, 0 1, 1 1, 1 0, 0 0))',
            4326
          ),
          $2::jsonb,
          now(),
          true
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          state = EXCLUDED.state,
          district = EXCLUDED.district,
          coverage_type = EXCLUDED.coverage_type,
          geometry = EXCLUDED.geometry,
          source_metadata = EXCLUDED.source_metadata,
          source_updated_at = EXCLUDED.source_updated_at,
          is_active = EXCLUDED.is_active,
          updated_at = now()
      `,
      [
        COVERAGE_REGION_ID,
        JSON.stringify({
          purpose: 'stage-2-local-development-seed',
          synthetic: true,
        }),
      ],
    );

    await client.query(
      `
        INSERT INTO risk_zones (
          id,
          coverage_region_id,
          name,
          description,
          category,
          severity,
          geometry,
          warning_distance_m,
          advisory_text,
          source,
          source_reference,
          is_synthetic,
          is_active
        )
        VALUES (
          $1,
          $2,
          'Stage 2 Synthetic Risk Zone',
          'Synthetic local-development geometry only.',
          'SYNTHETIC_TEST',
          'TEST',
          ST_GeomFromText(
            'POLYGON((0.2 0.2, 0.2 0.8, 0.8 0.8, 0.8 0.2, 0.2 0.2))',
            4326
          ),
          250,
          'Synthetic advisory for local development only.',
          'Synthetic development seed',
          'stage2-local-seed',
          true,
          true
        )
        ON CONFLICT (id) DO UPDATE SET
          coverage_region_id = EXCLUDED.coverage_region_id,
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          category = EXCLUDED.category,
          severity = EXCLUDED.severity,
          geometry = EXCLUDED.geometry,
          warning_distance_m = EXCLUDED.warning_distance_m,
          advisory_text = EXCLUDED.advisory_text,
          source = EXCLUDED.source,
          source_reference = EXCLUDED.source_reference,
          is_synthetic = EXCLUDED.is_synthetic,
          is_active = EXCLUDED.is_active,
          updated_at = now()
      `,
      [
        RISK_ZONE_ID,
        COVERAGE_REGION_ID,
      ],
    );

    await client.query('COMMIT');

    console.log(
      'Stage 2 synthetic development seed applied.',
    );
  }
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
