import type {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage3AccountFoundation1788519151628
  implements MigrationInterface
{
  name = 'Stage3AccountFoundation1788519151628';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "auth_user_id" uuid NOT NULL,
        "role" varchar(32) NOT NULL DEFAULT 'TOURIST',
        "status" varchar(32) NOT NULL DEFAULT 'ACTIVE',
        "deleted_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "chk_users_role"
          CHECK (
            "role" IN (
              'TOURIST',
              'SOC_OPERATOR',
              'SOC_SUPERVISOR',
              'RESPONDER'
            )
          ),
        CONSTRAINT "chk_users_status"
          CHECK (
            "status" IN (
              'ACTIVE',
              'DISABLED',
              'DELETION_PENDING',
              'DELETED'
            )
          ),
        CONSTRAINT "chk_users_deleted_at_status"
          CHECK (
            (
              "status" = 'DELETED'
              AND "deleted_at" IS NOT NULL
            )
            OR
            (
              "status" <> 'DELETED'
              AND "deleted_at" IS NULL
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_users_auth_user_id"
        ON "users" ("auth_user_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "tourist_profiles" (
        "user_id" uuid NOT NULL,
        "full_name" varchar(160),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_tourist_profiles"
          PRIMARY KEY ("user_id"),
        CONSTRAINT "fk_tourist_profiles_user"
          FOREIGN KEY ("user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "emergency_contacts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tourist_user_id" uuid NOT NULL,
        "name" varchar(160) NOT NULL,
        "relationship" varchar(80),
        "phone_number" varchar(32) NOT NULL,
        "email" varchar(320),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_emergency_contacts"
          PRIMARY KEY ("id"),
        CONSTRAINT "fk_emergency_contacts_tourist_profile"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "tourist_profiles"("user_id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_emergency_contacts_tourist_user_id"
        ON "emergency_contacts" ("tourist_user_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "account_deletion_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "status" varchar(32) NOT NULL DEFAULT 'REQUESTED',
        "requested_at" timestamptz NOT NULL DEFAULT now(),
        "completed_at" timestamptz,
        "failure_code" varchar(64),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_account_deletion_requests"
          PRIMARY KEY ("id"),
        CONSTRAINT "uq_account_deletion_requests_user_id"
          UNIQUE ("user_id"),
        CONSTRAINT "chk_account_deletion_requests_status"
          CHECK (
            "status" IN (
              'REQUESTED',
              'PROCESSING',
              'COMPLETED',
              'FAILED'
            )
          ),
        CONSTRAINT "fk_account_deletion_requests_user"
          FOREIGN KEY ("user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "account_deletion_requests"`,
    );

    await queryRunner.query(
      `DROP TABLE IF EXISTS "emergency_contacts"`,
    );

    await queryRunner.query(
      `DROP TABLE IF EXISTS "tourist_profiles"`,
    );

    await queryRunner.query(
      `DROP TABLE IF EXISTS "users"`,
    );
  }
}
