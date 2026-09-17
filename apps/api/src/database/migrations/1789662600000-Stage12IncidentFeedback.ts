import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage12IncidentFeedback1789662600000
  implements MigrationInterface
{
  name = 'Stage12IncidentFeedback1789662600000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "incident_feedbacks" (
        "incident_id" uuid NOT NULL,
        "tourist_user_id" uuid NOT NULL,
        "rating" smallint NOT NULL,
        "comment" text,
        "created_at" timestamptz
          NOT NULL DEFAULT now(),

        CONSTRAINT "pk_incident_feedbacks"
          PRIMARY KEY ("incident_id"),
        CONSTRAINT "fk_incident_feedbacks_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents" ("id")
          ON DELETE RESTRICT,
        CONSTRAINT "fk_incident_feedbacks_tourist_user"
          FOREIGN KEY ("tourist_user_id")
          REFERENCES "users" ("id")
          ON DELETE RESTRICT,
        CONSTRAINT "chk_incident_feedbacks_rating"
          CHECK (
            "rating" >= 1
            AND "rating" <= 5
          ),
        CONSTRAINT "chk_incident_feedbacks_comment"
          CHECK (
            "comment" IS NULL
            OR (
              length(btrim("comment")) > 0
              AND char_length("comment") <= 2000
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_feedbacks_tourist_created_at"
      ON "incident_feedbacks" (
        "tourist_user_id",
        "created_at"
      )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "incident_feedbacks"
    `);
  }
}
