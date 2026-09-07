import {
  type MigrationInterface,
  type QueryRunner,
} from 'typeorm';

export class Stage8IncidentLifecycleFoundation1788796800000
  implements MigrationInterface
{
  name =
    'Stage8IncidentLifecycleFoundation1788796800000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_acknowledgement_consistency"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_status"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD COLUMN "assigned_responder_user_id" uuid,
      ADD COLUMN "assigned_at" timestamptz,
      ADD COLUMN "resolved_at" timestamptz,
      ADD COLUMN "closed_at" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "fk_incidents_assigned_responder_user"
      FOREIGN KEY ("assigned_responder_user_id")
      REFERENCES "users"("id")
      ON DELETE RESTRICT
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_incidents_assigned_responder_user_id"
      ON "incidents" ("assigned_responder_user_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_status"
      CHECK (
        "status" IN (
          'REPORTED',
          'ACKNOWLEDGED',
          'TRIAGED',
          'ASSIGNED',
          'RESPONDING',
          'RESOLVED',
          'CLOSED'
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_acknowledgement_consistency"
      CHECK (
        (
          "status" = 'REPORTED'
          AND "acknowledged_at" IS NULL
          AND "acknowledged_by_user_id" IS NULL
        )
        OR
        (
          "status" <> 'REPORTED'
          AND "acknowledged_at" IS NOT NULL
          AND "acknowledged_by_user_id" IS NOT NULL
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_assignment_consistency"
      CHECK (
        (
          "status" IN (
            'REPORTED',
            'ACKNOWLEDGED',
            'TRIAGED'
          )
          AND "assigned_responder_user_id" IS NULL
          AND "assigned_at" IS NULL
        )
        OR
        (
          "status" IN (
            'ASSIGNED',
            'RESPONDING',
            'RESOLVED',
            'CLOSED'
          )
          AND "assigned_responder_user_id" IS NOT NULL
          AND "assigned_at" IS NOT NULL
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_resolution_consistency"
      CHECK (
        (
          "status" IN (
            'REPORTED',
            'ACKNOWLEDGED',
            'TRIAGED',
            'ASSIGNED',
            'RESPONDING'
          )
          AND "resolved_at" IS NULL
        )
        OR
        (
          "status" IN ('RESOLVED', 'CLOSED')
          AND "resolved_at" IS NOT NULL
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_closure_consistency"
      CHECK (
        (
          "status" <> 'CLOSED'
          AND "closed_at" IS NULL
        )
        OR
        (
          "status" = 'CLOSED'
          AND "closed_at" IS NOT NULL
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_lifecycle_timestamp_order"
      CHECK (
        (
          "assigned_at" IS NULL
          OR "acknowledged_at" IS NULL
          OR "assigned_at" >= "acknowledged_at"
        )
        AND
        (
          "resolved_at" IS NULL
          OR "assigned_at" IS NULL
          OR "resolved_at" >= "assigned_at"
        )
        AND
        (
          "closed_at" IS NULL
          OR "resolved_at" IS NULL
          OR "closed_at" >= "resolved_at"
        )
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "incident_status_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "actor_user_id" uuid NOT NULL,
        "previous_status" varchar(32),
        "new_status" varchar(32) NOT NULL,
        "note" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_incident_status_events"
          PRIMARY KEY ("id"),
        CONSTRAINT "fk_incident_status_events_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "fk_incident_status_events_actor_user"
          FOREIGN KEY ("actor_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "chk_incident_status_events_previous_status"
          CHECK (
            "previous_status" IS NULL
            OR "previous_status" IN (
              'REPORTED',
              'ACKNOWLEDGED',
              'TRIAGED',
              'ASSIGNED',
              'RESPONDING',
              'RESOLVED',
              'CLOSED'
            )
          ),
        CONSTRAINT "chk_incident_status_events_new_status"
          CHECK (
            "new_status" IN (
              'REPORTED',
              'ACKNOWLEDGED',
              'TRIAGED',
              'ASSIGNED',
              'RESPONDING',
              'RESOLVED',
              'CLOSED'
            )
          ),
        CONSTRAINT "chk_incident_status_events_transition_shape"
          CHECK (
            (
              "previous_status" IS NULL
              AND "new_status" = 'REPORTED'
            )
            OR
            (
              "previous_status" IS NOT NULL
              AND "previous_status" <> "new_status"
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_status_events_incident_created_at"
      ON "incident_status_events"
        ("incident_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_status_events_actor_user_id"
      ON "incident_status_events"
        ("actor_user_id")
    `);

    /*
     * Stage 7 predates the append-only timeline table.
     * Backfill factual lifecycle events from authoritative
     * persisted incident timestamps/actors.
     */
    await queryRunner.query(`
      INSERT INTO "incident_status_events" (
        "incident_id",
        "actor_user_id",
        "previous_status",
        "new_status",
        "note",
        "created_at"
      )
      SELECT
        "id",
        "tourist_user_id",
        NULL,
        'REPORTED',
        NULL,
        "created_at"
      FROM "incidents"
    `);

    await queryRunner.query(`
      INSERT INTO "incident_status_events" (
        "incident_id",
        "actor_user_id",
        "previous_status",
        "new_status",
        "note",
        "created_at"
      )
      SELECT
        "id",
        "acknowledged_by_user_id",
        'REPORTED',
        'ACKNOWLEDGED',
        NULL,
        "acknowledged_at"
      FROM "incidents"
      WHERE
        "status" = 'ACKNOWLEDGED'
        AND "acknowledged_by_user_id" IS NOT NULL
        AND "acknowledged_at" IS NOT NULL
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM "incidents"
          WHERE "status" NOT IN (
            'REPORTED',
            'ACKNOWLEDGED'
          )
        ) THEN
          RAISE EXCEPTION
            'Cannot roll back Stage 8 lifecycle migration while incidents contain post-Stage-7 lifecycle states.';
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      DROP TABLE "incident_status_events"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_lifecycle_timestamp_order"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_closure_consistency"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_resolution_consistency"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_assignment_consistency"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_acknowledgement_consistency"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "chk_incidents_status"
    `);

    await queryRunner.query(`
      DROP INDEX "idx_incidents_assigned_responder_user_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP CONSTRAINT "fk_incidents_assigned_responder_user"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      DROP COLUMN "closed_at",
      DROP COLUMN "resolved_at",
      DROP COLUMN "assigned_at",
      DROP COLUMN "assigned_responder_user_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_status"
      CHECK (
        "status" IN (
          'REPORTED',
          'ACKNOWLEDGED'
        )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_acknowledgement_consistency"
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
    `);
  }
}
