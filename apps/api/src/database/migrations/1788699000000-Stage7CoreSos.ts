import type {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage7CoreSos1788699000000
  implements MigrationInterface
{
  name = 'Stage7CoreSos1788699000000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "incidents" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tourist_user_id" uuid NOT NULL,
        "client_request_id" uuid NOT NULL,
        "incident_type" varchar(32) NOT NULL DEFAULT 'SOS',
        "status" varchar(32) NOT NULL DEFAULT 'REPORTED',
        "location" geometry(Point, 4326),
        "location_accuracy_m" double precision,
        "location_captured_at" timestamptz,
        "location_source" varchar(32),
        "acknowledged_at" timestamptz,
        "acknowledged_by_user_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT "pk_incidents"
          PRIMARY KEY ("id"),

        CONSTRAINT "fk_incidents_tourist_user"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_incidents_acknowledged_by_user"
          FOREIGN KEY ("acknowledged_by_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "chk_incidents_type"
          CHECK (
            "incident_type" IN ('SOS')
          ),

        CONSTRAINT "chk_incidents_status"
          CHECK (
            "status" IN (
              'REPORTED',
              'ACKNOWLEDGED'
            )
          ),

        CONSTRAINT "chk_incidents_location_source"
          CHECK (
            "location_source" IS NULL
            OR "location_source" IN (
              'SOS_SUBMISSION',
              'CURRENT_LOCATION'
            )
          ),

        CONSTRAINT "chk_incidents_location_consistency"
          CHECK (
            (
              "location" IS NULL
              AND "location_accuracy_m" IS NULL
              AND "location_captured_at" IS NULL
              AND "location_source" IS NULL
            )
            OR
            (
              "location" IS NOT NULL
              AND "location_accuracy_m" IS NOT NULL
              AND "location_accuracy_m" >= 0
              AND "location_captured_at" IS NOT NULL
              AND "location_source" IS NOT NULL
            )
          ),

        CONSTRAINT "chk_incidents_acknowledgement_consistency"
          CHECK (
            (
              "status" = 'REPORTED'
              AND "acknowledged_at" IS NULL
              AND "acknowledged_by_user_id" IS NULL
            )
            OR
            (
              "status" = 'ACKNOWLEDGED'
              AND "acknowledged_at" IS NOT NULL
              AND "acknowledged_by_user_id" IS NOT NULL
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX
        "uq_incidents_tourist_client_request_id"
        ON "incidents" (
          "tourist_user_id",
          "client_request_id"
        )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incidents_tourist_created_at"
        ON "incidents" (
          "tourist_user_id",
          "created_at"
        )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incidents_status_created_at"
        ON "incidents" (
          "status",
          "created_at"
        )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incidents_location"
        ON "incidents"
        USING GIST ("location")
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "incidents"
    `);
  }
}
