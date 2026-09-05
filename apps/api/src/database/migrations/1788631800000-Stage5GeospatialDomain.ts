import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Stage5GeospatialDomain1788631800000
  implements MigrationInterface
{
  name = 'Stage5GeospatialDomain1788631800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        ADD COLUMN "created_by_user_id" uuid
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        ADD CONSTRAINT "chk_risk_zones_category"
          CHECK (
            "category" IN (
              'LANDSLIDE',
              'FLOOD',
              'ROAD_CLOSURE',
              'RESTRICTED_AREA',
              'HIGH_ALTITUDE',
              'SEVERE_WEATHER',
              'CROWD',
              'OTHER'
            )
          )
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        ADD CONSTRAINT "chk_risk_zones_severity"
          CHECK (
            "severity" IN (
              'LOW',
              'MODERATE',
              'HIGH',
              'EXTREME'
            )
          )
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        ADD CONSTRAINT "fk_risk_zones_created_by_user"
          FOREIGN KEY ("created_by_user_id")
          REFERENCES "users"("id")
          ON DELETE SET NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_risk_zones_created_by_user_id"
        ON "risk_zones" ("created_by_user_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "idx_risk_zones_created_by_user_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        DROP CONSTRAINT IF EXISTS "fk_risk_zones_created_by_user"
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        DROP CONSTRAINT IF EXISTS "chk_risk_zones_severity"
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        DROP CONSTRAINT IF EXISTS "chk_risk_zones_category"
    `);

    await queryRunner.query(`
      ALTER TABLE "risk_zones"
        DROP COLUMN IF EXISTS "created_by_user_id"
    `);
  }
}
