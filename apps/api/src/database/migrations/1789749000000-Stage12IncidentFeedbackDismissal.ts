import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage12IncidentFeedbackDismissal1789749000000
  implements MigrationInterface
{
  name =
    'Stage12IncidentFeedbackDismissal1789749000000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "incident_feedback_dismissals" (
        "incident_id" uuid NOT NULL,
        "tourist_user_id" uuid NOT NULL,
        "created_at" timestamptz
          NOT NULL DEFAULT now(),

        CONSTRAINT "pk_incident_feedback_dismissals"
          PRIMARY KEY ("incident_id"),
        CONSTRAINT "fk_incident_feedback_dismissals_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents" ("id")
          ON DELETE RESTRICT,
        CONSTRAINT "fk_incident_feedback_dismissals_tourist_user"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "users" ("id")
          ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_feedback_dismissals_tourist_created_at"
      ON "incident_feedback_dismissals" (
        "tourist_user_id",
        "created_at"
      )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "incident_feedback_dismissals"
    `);
  }
}
