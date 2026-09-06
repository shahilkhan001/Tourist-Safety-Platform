import type {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage6LocationAndGeofencing1788663600000
  implements MigrationInterface
{
  name =
    'Stage6LocationAndGeofencing1788663600000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "current_locations" (
        "tourist_user_id" uuid NOT NULL,
        "geometry" geometry(Point, 4326) NOT NULL,
        "accuracy_m" double precision NOT NULL,
        "captured_at" timestamptz NOT NULL,
        "received_at" timestamptz NOT NULL DEFAULT now(),
        "source" varchar(32) NOT NULL,
        CONSTRAINT "pk_current_locations"
          PRIMARY KEY ("tourist_user_id"),
        CONSTRAINT "fk_current_locations_tourist_user"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "users"("id")
          ON DELETE CASCADE,
        CONSTRAINT "chk_current_locations_accuracy_nonnegative"
          CHECK ("accuracy_m" >= 0),
        CONSTRAINT "chk_current_locations_source"
          CHECK (
            "source" IN ('BROWSER_GEOLOCATION')
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_current_locations_geometry"
        ON "current_locations"
        USING GIST ("geometry")
    `);

    await queryRunner.query(`
      CREATE TABLE "tourist_zone_states" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tourist_user_id" uuid NOT NULL,
        "risk_zone_id" uuid NOT NULL,
        "state" varchar(24) NOT NULL,
        "last_transition_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_tourist_zone_states"
          PRIMARY KEY ("id"),
        CONSTRAINT "fk_tourist_zone_states_tourist_user"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "users"("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_tourist_zone_states_risk_zone"
          FOREIGN KEY ("risk_zone_id")
          REFERENCES "risk_zones"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "chk_tourist_zone_states_state"
          CHECK (
            "state" IN (
              'OUTSIDE',
              'APPROACHING',
              'INSIDE'
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX
        "uq_tourist_zone_states_user_zone"
        ON "tourist_zone_states" (
          "tourist_user_id",
          "risk_zone_id"
        )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_tourist_zone_states_tourist_user_id"
        ON "tourist_zone_states" ("tourist_user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_tourist_zone_states_risk_zone_id"
        ON "tourist_zone_states" ("risk_zone_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "geofence_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tourist_user_id" uuid NOT NULL,
        "risk_zone_id" uuid NOT NULL,
        "event_type" varchar(32) NOT NULL,
        "from_state" varchar(24) NOT NULL,
        "to_state" varchar(24) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_geofence_events"
          PRIMARY KEY ("id"),
        CONSTRAINT "fk_geofence_events_tourist_user"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "users"("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_geofence_events_risk_zone"
          FOREIGN KEY ("risk_zone_id")
          REFERENCES "risk_zones"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "chk_geofence_events_type"
          CHECK (
            "event_type" IN (
              'APPROACH_STARTED',
              'ENTERED',
              'EXITED',
              'WARNING_SENT'
            )
          ),
        CONSTRAINT "chk_geofence_events_from_state"
          CHECK (
            "from_state" IN (
              'OUTSIDE',
              'APPROACHING',
              'INSIDE'
            )
          ),
        CONSTRAINT "chk_geofence_events_to_state"
          CHECK (
            "to_state" IN (
              'OUTSIDE',
              'APPROACHING',
              'INSIDE'
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_geofence_events_tourist_created_at"
        ON "geofence_events" (
          "tourist_user_id",
          "created_at"
        )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_geofence_events_risk_zone_created_at"
        ON "geofence_events" (
          "risk_zone_id",
          "created_at"
        )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "geofence_events"
    `);

    await queryRunner.query(`
      DROP TABLE IF EXISTS "tourist_zone_states"
    `);

    await queryRunner.query(`
      DROP TABLE IF EXISTS "current_locations"
    `);
  }
}
