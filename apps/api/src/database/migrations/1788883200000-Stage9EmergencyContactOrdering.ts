import type {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage9EmergencyContactOrdering1788883200000
  implements MigrationInterface
{
  name = 'Stage9EmergencyContactOrdering1788883200000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "emergency_contacts"
        ADD COLUMN "sort_order" integer
    `);

    await queryRunner.query(`
      WITH ranked_contacts AS (
        SELECT
          "id",
          ROW_NUMBER() OVER (
            PARTITION BY "tourist_user_id"
            ORDER BY "created_at" ASC, "id" ASC
          ) - 1 AS "sort_order"
        FROM "emergency_contacts"
      )
      UPDATE "emergency_contacts" AS contact
      SET "sort_order" = ranked."sort_order"
      FROM ranked_contacts AS ranked
      WHERE contact."id" = ranked."id"
    `);

    await queryRunner.query(`
      ALTER TABLE "emergency_contacts"
        ALTER COLUMN "sort_order" SET NOT NULL,
        ALTER COLUMN "sort_order" SET DEFAULT 0
    `);

    await queryRunner.query(`
      ALTER TABLE "emergency_contacts"
        ADD CONSTRAINT "chk_emergency_contacts_sort_order"
        CHECK ("sort_order" >= 0)
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_emergency_contacts_tourist_sort_order"
        ON "emergency_contacts" (
          "tourist_user_id",
          "sort_order",
          "created_at",
          "id"
        )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS
        "idx_emergency_contacts_tourist_sort_order"
    `);

    await queryRunner.query(`
      ALTER TABLE "emergency_contacts"
        DROP CONSTRAINT IF EXISTS
          "chk_emergency_contacts_sort_order"
    `);

    await queryRunner.query(`
      ALTER TABLE "emergency_contacts"
        DROP COLUMN IF EXISTS "sort_order"
    `);
  }
}
