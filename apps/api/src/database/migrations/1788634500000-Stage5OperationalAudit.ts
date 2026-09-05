import type {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage5OperationalAudit1788634500000
  implements MigrationInterface
{
  name = 'Stage5OperationalAudit1788634500000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "actor_user_id" uuid NOT NULL,
        "action" varchar(80) NOT NULL,
        "resource_type" varchar(80) NOT NULL,
        "resource_id" varchar(128) NOT NULL,
        "metadata" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_audit_logs"
          PRIMARY KEY ("id"),
        CONSTRAINT "fk_audit_logs_actor_user"
          FOREIGN KEY ("actor_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_actor_user_id"
        ON "audit_logs" ("actor_user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_resource"
        ON "audit_logs" (
          "resource_type",
          "resource_id"
        )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_created_at"
        ON "audit_logs" ("created_at")
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "audit_logs"
    `);
  }
}
