import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialGeospatialFoundation1788457740000
  implements MigrationInterface
{
  name = 'InitialGeospatialFoundation1788457740000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE SCHEMA IF NOT EXISTS "extensions"`,
    );

    await queryRunner.query(
      `CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA "extensions"`,
    );

    // PostGIS may already exist in another schema, as with the local
    // postgis/postgis image. Resolve its actual schema for this transaction.
    await queryRunner.query(`
      SELECT set_config(
        'search_path',
        'public,' || quote_ident(namespace.nspname),
        true
      )
      FROM pg_extension extension
      INNER JOIN pg_namespace namespace
        ON namespace.oid = extension.extnamespace
      WHERE extension.extname = 'postgis'
    `);

    await queryRunner.query(`
      CREATE TABLE "coverage_regions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(160) NOT NULL,
        "state" varchar(120),
        "district" varchar(120),
        "coverage_type" varchar(80) NOT NULL,
        "geometry" geometry(MultiPolygon, 4326) NOT NULL,
        "source_metadata" jsonb,
        "source_updated_at" timestamptz,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_coverage_regions" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_coverage_regions_geometry"
        ON "coverage_regions"
        USING GIST ("geometry")
    `);

    await queryRunner.query(`
      CREATE TABLE "risk_zones" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "coverage_region_id" uuid NOT NULL,
        "name" varchar(160) NOT NULL,
        "description" text,
        "category" varchar(64) NOT NULL,
        "severity" varchar(32) NOT NULL,
        "geometry" geometry(MultiPolygon, 4326) NOT NULL,
        "warning_distance_m" integer,
        "advisory_text" text,
        "source" varchar(255),
        "source_reference" text,
        "is_synthetic" boolean NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "valid_from" timestamptz,
        "valid_until" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_risk_zones" PRIMARY KEY ("id"),
        CONSTRAINT "fk_risk_zones_coverage_region"
          FOREIGN KEY ("coverage_region_id")
          REFERENCES "coverage_regions"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "chk_risk_zones_warning_distance_nonnegative"
          CHECK (
            "warning_distance_m" IS NULL
            OR "warning_distance_m" >= 0
          ),
        CONSTRAINT "chk_risk_zones_validity_period"
          CHECK (
            "valid_from" IS NULL
            OR "valid_until" IS NULL
            OR "valid_until" > "valid_from"
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_risk_zones_coverage_region_id"
        ON "risk_zones" ("coverage_region_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_risk_zones_geometry"
        ON "risk_zones"
        USING GIST ("geometry")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "risk_zones"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "coverage_regions"`);

    // PostGIS is intentionally retained because it may be provider-managed
    // or may have existed before this application migration.
  }
}
