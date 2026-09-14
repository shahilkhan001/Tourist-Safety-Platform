import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage11IncidentPriorityFoundation1789142400000
  implements MigrationInterface
{
  name =
    'Stage11IncidentPriorityFoundation1789142400000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "incidents"
        ADD COLUMN "computed_priority" varchar(16)
          NOT NULL DEFAULT 'UNKNOWN',
        ADD COLUMN "effective_priority" varchar(16)
          NOT NULL DEFAULT 'UNKNOWN',
        ADD COLUMN "priority_reasons" jsonb
          NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN "priority_signals" jsonb
          NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN "priority_ruleset_version" varchar(64),
        ADD COLUMN "priority_evaluated_at" timestamptz,
        ADD COLUMN "priority_override_priority" varchar(16),
        ADD COLUMN "priority_override_reason" text,
        ADD COLUMN "priority_override_by_user_id" uuid,
        ADD COLUMN "priority_override_at" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
        ADD CONSTRAINT "chk_incidents_computed_priority"
          CHECK (
            "computed_priority" IN (
              'CRITICAL',
              'HIGH',
              'MEDIUM',
              'STANDARD',
              'UNKNOWN'
            )
          ),
        ADD CONSTRAINT "chk_incidents_effective_priority"
          CHECK (
            "effective_priority" IN (
              'CRITICAL',
              'HIGH',
              'MEDIUM',
              'STANDARD',
              'UNKNOWN'
            )
          ),
        ADD CONSTRAINT "chk_incidents_priority_override_priority"
          CHECK (
            "priority_override_priority" IS NULL
            OR "priority_override_priority" IN (
              'CRITICAL',
              'HIGH',
              'MEDIUM',
              'STANDARD',
              'UNKNOWN'
            )
          ),
        ADD CONSTRAINT "chk_incidents_priority_evidence_shape"
          CHECK (
            jsonb_typeof("priority_reasons") = 'array'
            AND jsonb_typeof("priority_signals") = 'array'
          ),
        ADD CONSTRAINT "chk_incidents_priority_evaluation_consistency"
          CHECK (
            (
              "priority_evaluated_at" IS NULL
              AND "priority_ruleset_version" IS NULL
            )
            OR
            (
              "priority_evaluated_at" IS NOT NULL
              AND "priority_ruleset_version" IS NOT NULL
            )
          ),
        ADD CONSTRAINT "chk_incidents_priority_override_consistency"
          CHECK (
            (
              "priority_override_priority" IS NULL
              AND "priority_override_reason" IS NULL
              AND "priority_override_by_user_id" IS NULL
              AND "priority_override_at" IS NULL
            )
            OR
            (
              "priority_override_priority" IS NOT NULL
              AND "priority_override_reason" IS NOT NULL
              AND "priority_override_by_user_id" IS NOT NULL
              AND "priority_override_at" IS NOT NULL
            )
          ),
        ADD CONSTRAINT "chk_incidents_effective_priority_consistency"
          CHECK (
            "effective_priority" =
              COALESCE(
                "priority_override_priority",
                "computed_priority"
              )
          )
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
        ADD CONSTRAINT "fk_incidents_priority_override_by_user"
          FOREIGN KEY ("priority_override_by_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incidents_effective_priority_created_at"
      ON "incidents" (
        "effective_priority",
        "created_at"
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "incident_priority_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "event_type" varchar(32) NOT NULL,
        "trigger" varchar(40) NOT NULL,
        "actor_user_id" uuid,
        "computed_priority" varchar(16) NOT NULL,
        "effective_priority" varchar(16) NOT NULL,
        "reasons" jsonb NOT NULL,
        "signals" jsonb NOT NULL,
        "ruleset_version" varchar(64),
        "override_priority" varchar(16),
        "action_reason" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT "pk_incident_priority_events"
          PRIMARY KEY ("id"),

        CONSTRAINT "fk_incident_priority_events_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents"("id")
          ON DELETE CASCADE,

        CONSTRAINT "fk_incident_priority_events_actor_user"
          FOREIGN KEY ("actor_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "chk_incident_priority_events_type"
          CHECK (
            "event_type" IN (
              'EVALUATED',
              'OVERRIDE_SET',
              'OVERRIDE_CLEARED'
            )
          ),

        CONSTRAINT "chk_incident_priority_events_trigger"
          CHECK (
            "trigger" IN (
              'SOS_CREATED',
              'RISK_ZONE_CHANGED',
              'OPERATOR_OVERRIDE',
              'OVERRIDE_CLEARED',
              'MANUAL_RECALCULATION'
            )
          ),

        CONSTRAINT "chk_incident_priority_events_computed_priority"
          CHECK (
            "computed_priority" IN (
              'CRITICAL',
              'HIGH',
              'MEDIUM',
              'STANDARD',
              'UNKNOWN'
            )
          ),

        CONSTRAINT "chk_incident_priority_events_effective_priority"
          CHECK (
            "effective_priority" IN (
              'CRITICAL',
              'HIGH',
              'MEDIUM',
              'STANDARD',
              'UNKNOWN'
            )
          ),

        CONSTRAINT "chk_incident_priority_events_override_priority"
          CHECK (
            "override_priority" IS NULL
            OR "override_priority" IN (
              'CRITICAL',
              'HIGH',
              'MEDIUM',
              'STANDARD',
              'UNKNOWN'
            )
          ),

        CONSTRAINT "chk_incident_priority_events_evidence_shape"
          CHECK (
            jsonb_typeof("reasons") = 'array'
            AND jsonb_typeof("signals") = 'array'
          ),

        CONSTRAINT "chk_incident_priority_events_operator_action"
          CHECK (
            "event_type" = 'EVALUATED'
            OR (
              "actor_user_id" IS NOT NULL
              AND "action_reason" IS NOT NULL
            )
          ),

        CONSTRAINT "chk_incident_priority_events_override_event_shape"
          CHECK (
            "event_type" NOT IN (
              'OVERRIDE_SET',
              'OVERRIDE_CLEARED'
            )
            OR (
              "event_type" = 'OVERRIDE_SET'
              AND "override_priority" IS NOT NULL
            )
            OR (
              "event_type" = 'OVERRIDE_CLEARED'
              AND "override_priority" IS NULL
            )
          ),

        CONSTRAINT "chk_incident_priority_events_event_trigger_consistency"
          CHECK (
            (
              "event_type" = 'EVALUATED'
              AND "trigger" IN (
                'SOS_CREATED',
                'RISK_ZONE_CHANGED',
                'MANUAL_RECALCULATION'
              )
            )
            OR (
              "event_type" = 'OVERRIDE_SET'
              AND "trigger" = 'OPERATOR_OVERRIDE'
            )
            OR (
              "event_type" = 'OVERRIDE_CLEARED'
              AND "trigger" = 'OVERRIDE_CLEARED'
            )
          ),

        CONSTRAINT "chk_incident_priority_events_effective_consistency"
          CHECK (
            "effective_priority" =
              COALESCE(
                "override_priority",
                "computed_priority"
              )
          ),

        CONSTRAINT "chk_incident_priority_events_ruleset_consistency"
          CHECK (
            "event_type" <> 'EVALUATED'
            OR "ruleset_version" IS NOT NULL
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_priority_events_incident_created_at"
      ON "incident_priority_events" (
        "incident_id",
        "created_at"
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_priority_events_actor_user_id"
      ON "incident_priority_events" (
        "actor_user_id"
      )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "incident_priority_events"
    `);

    await queryRunner.query(`
      DROP INDEX
        "idx_incidents_effective_priority_created_at"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
        DROP CONSTRAINT
          "fk_incidents_priority_override_by_user"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
        DROP CONSTRAINT
          "chk_incidents_effective_priority_consistency",
        DROP CONSTRAINT
          "chk_incidents_priority_override_consistency",
        DROP CONSTRAINT
          "chk_incidents_priority_evaluation_consistency",
        DROP CONSTRAINT
          "chk_incidents_priority_evidence_shape",
        DROP CONSTRAINT
          "chk_incidents_priority_override_priority",
        DROP CONSTRAINT
          "chk_incidents_effective_priority",
        DROP CONSTRAINT
          "chk_incidents_computed_priority"
    `);

    await queryRunner.query(`
      ALTER TABLE "incidents"
        DROP COLUMN "priority_override_at",
        DROP COLUMN "priority_override_by_user_id",
        DROP COLUMN "priority_override_reason",
        DROP COLUMN "priority_override_priority",
        DROP COLUMN "priority_evaluated_at",
        DROP COLUMN "priority_ruleset_version",
        DROP COLUMN "priority_signals",
        DROP COLUMN "priority_reasons",
        DROP COLUMN "effective_priority",
        DROP COLUMN "computed_priority"
    `);
  }
}
