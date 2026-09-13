import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage10VoiceIncidentCommunication1789056000000
  implements MigrationInterface
{
  name =
    'Stage10VoiceIncidentCommunication1789056000000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "incident_attachments"
      ADD COLUMN "content_sha256" varchar(64)
    `);

    await queryRunner.query(`
      ALTER TABLE "incident_attachments"
      ADD CONSTRAINT "chk_incident_attachments_content_sha256"
      CHECK (
        "content_sha256" IS NULL
        OR "content_sha256" ~ '^[0-9a-f]{64}$'
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "incident_attachments"
      ADD CONSTRAINT "chk_incident_attachments_voice_metadata"
      CHECK (
        "media_type" <> 'VOICE'
        OR (
          "content_sha256" IS NOT NULL
          AND "duration_ms" IS NOT NULL
          AND "duration_ms" > 0
        )
      )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "incident_attachments"
      DROP CONSTRAINT
        "chk_incident_attachments_voice_metadata"
    `);

    await queryRunner.query(`
      ALTER TABLE "incident_attachments"
      DROP CONSTRAINT
        "chk_incident_attachments_content_sha256"
    `);

    await queryRunner.query(`
      ALTER TABLE "incident_attachments"
      DROP COLUMN "content_sha256"
    `);
  }
}
