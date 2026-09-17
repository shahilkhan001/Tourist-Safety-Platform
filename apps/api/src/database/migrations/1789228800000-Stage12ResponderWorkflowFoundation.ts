import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage12ResponderWorkflowFoundation1789228800000
  implements MigrationInterface
{
  name =
    'Stage12ResponderWorkflowFoundation1789228800000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "responder_profiles" (
        "user_id" uuid NOT NULL,
        "display_name" varchar(160),
        "team_label" varchar(120),
        "availability" varchar(32)
          NOT NULL DEFAULT 'AVAILABLE',
        "created_at" timestamptz
          NOT NULL DEFAULT now(),
        "updated_at" timestamptz
          NOT NULL DEFAULT now(),

        CONSTRAINT "pk_responder_profiles"
          PRIMARY KEY ("user_id"),

        CONSTRAINT "fk_responder_profiles_user"
          FOREIGN KEY ("user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "chk_responder_profiles_availability"
          CHECK (
            "availability" IN (
              'AVAILABLE',
              'UNAVAILABLE'
            )
          )
      )
    `);

    /*
     * Preserve the pre-Stage-12 behavior for active responder
     * accounts while preventing inactive accounts from appearing
     * operationally available after migration.
     */
    await queryRunner.query(`
      INSERT INTO "responder_profiles" (
        "user_id",
        "availability",
        "created_at",
        "updated_at"
      )
      SELECT
        "id",
        CASE
          WHEN "status" = 'ACTIVE'
            THEN 'AVAILABLE'
          ELSE 'UNAVAILABLE'
        END,
        now(),
        now()
      FROM "users"
      WHERE "role" = 'RESPONDER'
    `);

    await queryRunner.query(`
      CREATE TABLE "responder_assignments" (
        "id" uuid NOT NULL
          DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "responder_user_id" uuid NOT NULL,
        "assigned_by_user_id" uuid NOT NULL,
        "state" varchar(32) NOT NULL,
        "assignment_note" varchar(2000),
        "assigned_at" timestamptz NOT NULL,
        "responding_at" timestamptz,
        "responding_by_user_id" uuid,
        "responding_note" varchar(2000),
        "completed_at" timestamptz,
        "completed_by_user_id" uuid,
        "completion_note" varchar(2000),
        "reassigned_at" timestamptz,
        "reassigned_by_user_id" uuid,
        "reassignment_note" varchar(2000),
        "created_at" timestamptz
          NOT NULL DEFAULT now(),

        CONSTRAINT "pk_responder_assignments"
          PRIMARY KEY ("id"),

        CONSTRAINT "fk_responder_assignments_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_responder_assignments_responder"
          FOREIGN KEY ("responder_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_responder_assignments_assigned_by"
          FOREIGN KEY ("assigned_by_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_responder_assignments_responding_by"
          FOREIGN KEY ("responding_by_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_responder_assignments_completed_by"
          FOREIGN KEY ("completed_by_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_responder_assignments_reassigned_by"
          FOREIGN KEY ("reassigned_by_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "chk_responder_assignments_state"
          CHECK (
            "state" IN (
              'ASSIGNED',
              'RESPONDING',
              'COMPLETED',
              'REASSIGNED'
            )
          ),

        CONSTRAINT "chk_responder_assignments_state_timestamps"
          CHECK (
            (
              "state" = 'ASSIGNED'
              AND "responding_at" IS NULL
              AND "completed_at" IS NULL
              AND "reassigned_at" IS NULL
            )
            OR
            (
              "state" = 'RESPONDING'
              AND "responding_at" IS NOT NULL
              AND "completed_at" IS NULL
              AND "reassigned_at" IS NULL
            )
            OR
            (
              "state" = 'COMPLETED'
              AND "responding_at" IS NOT NULL
              AND "completed_at" IS NOT NULL
              AND "reassigned_at" IS NULL
            )
            OR
            (
              "state" = 'REASSIGNED'
              AND "completed_at" IS NULL
              AND "reassigned_at" IS NOT NULL
            )
          ),

        CONSTRAINT "chk_responder_assignments_actor_timestamps"
          CHECK (
            (
            (
              "responding_at" IS NULL
              AND "responding_by_user_id" IS NULL
            )
            OR
            (
              "responding_at" IS NOT NULL
              AND "responding_by_user_id" IS NOT NULL
            )
          )
          AND (
            (
              "completed_at" IS NULL
              AND "completed_by_user_id" IS NULL
            )
            OR
            (
              "completed_at" IS NOT NULL
              AND "completed_by_user_id" IS NOT NULL
            )
          )
          AND (
            (
              "reassigned_at" IS NULL
              AND "reassigned_by_user_id" IS NULL
            )
            OR
            (
              "reassigned_at" IS NOT NULL
              AND "reassigned_by_user_id" IS NOT NULL
            )
          )
          ),

        CONSTRAINT "chk_responder_assignments_timestamp_order"
          CHECK (
            (
              "responding_at" IS NULL
              OR "responding_at" >= "assigned_at"
            )
            AND
            (
              "completed_at" IS NULL
              OR "completed_at" >= "assigned_at"
            )
            AND
            (
              "reassigned_at" IS NULL
              OR "reassigned_at" >= "assigned_at"
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_responder_assignments_incident_created"
      ON "responder_assignments" (
        "incident_id",
        "created_at"
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_responder_assignments_responder_created"
      ON "responder_assignments" (
        "responder_user_id",
        "created_at"
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX
        "uq_responder_assignments_open_incident"
      ON "responder_assignments" (
        "incident_id"
      )
      WHERE "state" IN (
        'ASSIGNED',
        'RESPONDING'
      )
    `);

    /*
     * Existing Stage 8+ assignments were persisted together with
     * lifecycle events. Refuse to invent actor/history data if that
     * invariant has somehow been violated.
     */
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM "incidents" AS i
          WHERE
            i."assigned_responder_user_id" IS NOT NULL
            AND NOT EXISTS (
              SELECT 1
              FROM "incident_status_events" AS e
              WHERE
                e."incident_id" = i."id"
                AND e."new_status" = 'ASSIGNED'
            )
        ) THEN
          RAISE EXCEPTION
            'Cannot backfill responder assignments: an assigned incident is missing its ASSIGNED lifecycle event';
        END IF;

        IF EXISTS (
          SELECT 1
          FROM "incidents" AS i
          WHERE
            i."status" IN (
              'RESPONDING',
              'RESOLVED',
              'CLOSED'
            )
            AND NOT EXISTS (
              SELECT 1
              FROM "incident_status_events" AS e
              WHERE
                e."incident_id" = i."id"
                AND e."new_status" = 'RESPONDING'
            )
        ) THEN
          RAISE EXCEPTION
            'Cannot backfill responder assignments: a responding incident is missing its RESPONDING lifecycle event';
        END IF;

        IF EXISTS (
          SELECT 1
          FROM "incidents" AS i
          WHERE
            i."status" IN (
              'RESOLVED',
              'CLOSED'
            )
            AND NOT EXISTS (
              SELECT 1
              FROM "incident_status_events" AS e
              WHERE
                e."incident_id" = i."id"
                AND e."new_status" = 'RESOLVED'
            )
        ) THEN
          RAISE EXCEPTION
            'Cannot backfill responder assignments: a resolved incident is missing its RESOLVED lifecycle event';
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      INSERT INTO "responder_assignments" (
        "incident_id",
        "responder_user_id",
        "assigned_by_user_id",
        "state",
        "assignment_note",
        "assigned_at",
        "responding_at",
        "responding_by_user_id",
        "responding_note",
        "completed_at",
        "completed_by_user_id",
        "completion_note",
        "created_at"
      )
      SELECT
        i."id",
        i."assigned_responder_user_id",
        assigned_event."actor_user_id",
        CASE
          WHEN i."status" = 'ASSIGNED'
            THEN 'ASSIGNED'
          WHEN i."status" = 'RESPONDING'
            THEN 'RESPONDING'
          WHEN i."status" IN (
            'RESOLVED',
            'CLOSED'
          )
            THEN 'COMPLETED'
        END,
        assigned_event."note",
        i."assigned_at",
        responding_event."created_at",
        responding_event."actor_user_id",
        responding_event."note",
        CASE
          WHEN i."status" IN (
            'RESOLVED',
            'CLOSED'
          )
            THEN i."resolved_at"
          ELSE NULL
        END,
        CASE
          WHEN i."status" IN (
            'RESOLVED',
            'CLOSED'
          )
            THEN resolved_event."actor_user_id"
          ELSE NULL
        END,
        CASE
          WHEN i."status" IN (
            'RESOLVED',
            'CLOSED'
          )
            THEN resolved_event."note"
          ELSE NULL
        END,
        i."assigned_at"
      FROM "incidents" AS i
      JOIN LATERAL (
        SELECT
          e."actor_user_id",
          e."note"
        FROM "incident_status_events" AS e
        WHERE
          e."incident_id" = i."id"
          AND e."new_status" = 'ASSIGNED'
        ORDER BY
          e."created_at" ASC,
          e."id" ASC
        LIMIT 1
      ) AS assigned_event
        ON true
      LEFT JOIN LATERAL (
        SELECT
          e."actor_user_id",
          e."note",
          e."created_at"
        FROM "incident_status_events" AS e
        WHERE
          e."incident_id" = i."id"
          AND e."new_status" = 'RESPONDING'
        ORDER BY
          e."created_at" ASC,
          e."id" ASC
        LIMIT 1
      ) AS responding_event
        ON true
      LEFT JOIN LATERAL (
        SELECT
          e."actor_user_id",
          e."note"
        FROM "incident_status_events" AS e
        WHERE
          e."incident_id" = i."id"
          AND e."new_status" = 'RESOLVED'
        ORDER BY
          e."created_at" ASC,
          e."id" ASC
        LIMIT 1
      ) AS resolved_event
        ON true
      WHERE
        i."assigned_responder_user_id"
          IS NOT NULL
        AND i."assigned_at" IS NOT NULL
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "responder_assignments"
    `);

    await queryRunner.query(`
      DROP TABLE "responder_profiles"
    `);
  }
}
