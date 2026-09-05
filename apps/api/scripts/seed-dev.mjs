import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from 'node:process';
import pg from 'pg';

const { Client } = pg;

const COVERAGE_REGION_ID =
  '00000000-0000-4000-8000-000000000201';

const RISK_ZONE_IDS = [
  '00000000-0000-4000-8000-000000000202',
  '00000000-0000-4000-8000-000000000203',
  '00000000-0000-4000-8000-000000000204',
  '00000000-0000-4000-8000-000000000205',
];

const COVERAGE_GEOMETRY_WKT =
  'POLYGON((88.58 27.29, 88.80 27.29, 88.80 27.41, 88.58 27.41, 88.58 27.29))';

const PILOT_RISK_ZONES = [
  {
    id: RISK_ZONE_IDS[0],
    name: 'Synthetic Gangtok East Slope Landslide Demo Zone',
    description:
      'Synthetic Stage 5 landslide-risk polygon for local development and demonstration only.',
    category: 'LANDSLIDE',
    severity: 'HIGH',
    geometryWkt:
      'POLYGON((88.615 27.323, 88.625 27.323, 88.625 27.332, 88.615 27.332, 88.615 27.323))',
    warningDistanceM: 1200,
    advisoryText:
      'Synthetic demo advisory: use caution near steep slopes and follow current local travel guidance.',
    source: 'Synthetic Stage 5 Sikkim pilot dataset',
    sourceReference:
      'local-seed:stage5-sikkim-pilot:gangtok-east-slope',
  },
  {
    id: RISK_ZONE_IDS[1],
    name: 'Synthetic Gangtok-Tsomgo Road Restriction Demo Zone',
    description:
      'Synthetic Stage 5 road-restriction polygon for local development and demonstration only.',
    category: 'ROAD_CLOSURE',
    severity: 'MODERATE',
    geometryWkt:
      'POLYGON((88.690 27.334, 88.705 27.334, 88.705 27.346, 88.690 27.346, 88.690 27.334))',
    warningDistanceM: 800,
    advisoryText:
      'Synthetic demo advisory: verify road conditions before continuing through this mapped area.',
    source: 'Synthetic Stage 5 Sikkim pilot dataset',
    sourceReference:
      'local-seed:stage5-sikkim-pilot:gangtok-tsomgo-road',
  },
  {
    id: RISK_ZONE_IDS[2],
    name: 'Synthetic Tsomgo High-Altitude Demo Zone',
    description:
      'Synthetic Stage 5 high-altitude polygon for local development and demonstration only.',
    category: 'HIGH_ALTITUDE',
    severity: 'HIGH',
    geometryWkt:
      'POLYGON((88.745 27.360, 88.772 27.360, 88.772 27.387, 88.745 27.387, 88.745 27.360))',
    warningDistanceM: 2500,
    advisoryText:
      'Synthetic demo advisory: allow time to acclimatize and monitor for symptoms associated with altitude.',
    source: 'Synthetic Stage 5 Sikkim pilot dataset',
    sourceReference:
      'local-seed:stage5-sikkim-pilot:tsomgo-high-altitude',
  },
  {
    id: RISK_ZONE_IDS[3],
    name: 'Synthetic Tsomgo Severe-Weather Demo Zone',
    description:
      'Synthetic Stage 5 severe-weather polygon for local development and demonstration only.',
    category: 'SEVERE_WEATHER',
    severity: 'EXTREME',
    geometryWkt:
      'POLYGON((88.760 27.372, 88.790 27.372, 88.790 27.400, 88.760 27.400, 88.760 27.372))',
    warningDistanceM: 3000,
    advisoryText:
      'Synthetic demo advisory: check current weather and road information before entering this mapped area.',
    source: 'Synthetic Stage 5 Sikkim pilot dataset',
    sourceReference:
      'local-seed:stage5-sikkim-pilot:tsomgo-severe-weather',
  },
];

const scriptDirectory =
  dirname(fileURLToPath(import.meta.url));

const apiDirectory =
  join(scriptDirectory, '..');

if (!process.env.DATABASE_URL) {
  try {
    loadEnvFile(
      join(apiDirectory, '.env'),
    );
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

const databaseUrl =
  process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required for the development seed.',
  );
}

const parsedUrl =
  new URL(databaseUrl);

const databaseName =
  decodeURIComponent(
    parsedUrl.pathname.replace(/^\/+/, ''),
  );

const allowedLocalHosts =
  new Set([
    'localhost',
    '127.0.0.1',
    '[::1]',
    '::1',
  ]);

if (
  !allowedLocalHosts.has(
    parsedUrl.hostname,
  )
) {
  throw new Error(
    'Refusing to run the Stage 5 synthetic Sikkim pilot seed against a non-local database.',
  );
}

if (
  databaseName.endsWith('_test')
) {
  throw new Error(
    'Refusing to run the development seed against an E2E test database.',
  );
}

if (
  process.env.NODE_ENV ===
  'production'
) {
  throw new Error(
    'Refusing to run the Stage 5 synthetic Sikkim pilot seed with NODE_ENV=production.',
  );
}

const shouldClear =
  process.argv.includes('--clear');

const client =
  new Client({
    connectionString:
      databaseUrl,
  });

await client.connect();

try {
  await client.query('BEGIN');

  await client.query(
    'SET LOCAL search_path TO public, extensions',
  );

  if (shouldClear) {
    await client.query(
      `
        DELETE FROM risk_zones
        WHERE id = ANY($1::uuid[])
      `,
      [RISK_ZONE_IDS],
    );

    await client.query(
      `
        DELETE FROM coverage_regions
        WHERE id = $1
      `,
      [COVERAGE_REGION_ID],
    );

    await client.query('COMMIT');

    console.log(
      'Stage 5 synthetic Sikkim pilot development seed removed.',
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
          'Synthetic Gangtok-Tsomgo Pilot Coverage',
          'Sikkim',
          'Gangtok',
          'SYNTHETIC_PILOT',
          ST_Multi(
            ST_GeomFromText(
              $2,
              4326
            )
          ),
          $3::jsonb,
          now(),
          true
        )
        ON CONFLICT (id) DO UPDATE SET
          name =
            EXCLUDED.name,
          state =
            EXCLUDED.state,
          district =
            EXCLUDED.district,
          coverage_type =
            EXCLUDED.coverage_type,
          geometry =
            EXCLUDED.geometry,
          source_metadata =
            EXCLUDED.source_metadata,
          source_updated_at =
            EXCLUDED.source_updated_at,
          is_active =
            EXCLUDED.is_active,
          updated_at =
            now()
      `,
      [
        COVERAGE_REGION_ID,
        COVERAGE_GEOMETRY_WKT,
        JSON.stringify({
          purpose:
            'stage-5-sikkim-pilot',
          synthetic: true,
          geography:
            'Gangtok urban area and Gangtok-Tsomgo tourist corridor',
          disclaimer:
            'Approximate synthetic development coverage only; not an official administrative boundary, hazard map, or government safety declaration.',
        }),
      ],
    );

    for (
      const zone of
      PILOT_RISK_ZONES
    ) {
      await client.query(
        `
          INSERT INTO risk_zones (
            id,
            coverage_region_id,
            created_by_user_id,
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
            is_active,
            valid_from,
            valid_until
          )
          VALUES (
            $1,
            $2,
            NULL,
            $3,
            $4,
            $5,
            $6,
            ST_Multi(
              ST_GeomFromText(
                $7,
                4326
              )
            ),
            $8,
            $9,
            $10,
            $11,
            true,
            true,
            NULL,
            NULL
          )
          ON CONFLICT (id) DO UPDATE SET
            coverage_region_id =
              EXCLUDED.coverage_region_id,
            created_by_user_id =
              NULL,
            name =
              EXCLUDED.name,
            description =
              EXCLUDED.description,
            category =
              EXCLUDED.category,
            severity =
              EXCLUDED.severity,
            geometry =
              EXCLUDED.geometry,
            warning_distance_m =
              EXCLUDED.warning_distance_m,
            advisory_text =
              EXCLUDED.advisory_text,
            source =
              EXCLUDED.source,
            source_reference =
              EXCLUDED.source_reference,
            is_synthetic =
              EXCLUDED.is_synthetic,
            is_active =
              EXCLUDED.is_active,
            valid_from =
              EXCLUDED.valid_from,
            valid_until =
              EXCLUDED.valid_until,
            updated_at =
              now()
        `,
        [
          zone.id,
          COVERAGE_REGION_ID,
          zone.name,
          zone.description,
          zone.category,
          zone.severity,
          zone.geometryWkt,
          zone.warningDistanceM,
          zone.advisoryText,
          zone.source,
          zone.sourceReference,
        ],
      );
    }

    const result =
      await client.query(
        `
          SELECT
            (
              SELECT count(*)::integer
              FROM coverage_regions
              WHERE id = $1
            ) AS coverage_count,
            (
              SELECT count(*)::integer
              FROM risk_zones
              WHERE id = ANY($2::uuid[])
            ) AS risk_zone_count
        `,
        [
          COVERAGE_REGION_ID,
          RISK_ZONE_IDS,
        ],
      );

    if (
      result.rows[0]
        .coverage_count !== 1 ||
      result.rows[0]
        .risk_zone_count !==
          PILOT_RISK_ZONES.length
    ) {
      throw new Error(
        'Stage 5 pilot seed verification failed.',
      );
    }

    await client.query('COMMIT');

    console.log(
      `Stage 5 synthetic Sikkim pilot development seed applied: 1 coverage region, ${PILOT_RISK_ZONES.length} risk zones.`,
    );
  }
} catch (error) {
  await client.query(
    'ROLLBACK',
  );

  throw error;
} finally {
  await client.end();
}
