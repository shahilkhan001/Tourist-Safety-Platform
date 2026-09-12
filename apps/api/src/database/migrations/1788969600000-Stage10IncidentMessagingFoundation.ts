import {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class Stage10IncidentMessagingFoundation1788969600000
  implements MigrationInterface
{
  name =
    'Stage10IncidentMessagingFoundation1788969600000';

  public async up(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "incident_attachments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "uploader_user_id" uuid NOT NULL,
        "storage_key" varchar(512) NOT NULL,
        "media_type" varchar(32) NOT NULL,
        "mime_type" varchar(160) NOT NULL,
        "size_bytes" bigint NOT NULL,
        "duration_ms" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,

        CONSTRAINT "pk_incident_attachments"
          PRIMARY KEY ("id"),

        CONSTRAINT "uq_incident_attachments_storage_key"
          UNIQUE ("storage_key"),

        CONSTRAINT "fk_incident_attachments_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_incident_attachments_uploader_user"
          FOREIGN KEY ("uploader_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "chk_incident_attachments_media_type"
          CHECK (
            "media_type" IN (
              'VOICE',
              'IMAGE',
              'VIDEO',
              'DOCUMENT'
            )
          ),

        CONSTRAINT "chk_incident_attachments_size_positive"
          CHECK ("size_bytes" > 0),

        CONSTRAINT "chk_incident_attachments_duration_nonnegative"
          CHECK (
            "duration_ms" IS NULL
            OR "duration_ms" >= 0
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_attachments_incident_created_at"
      ON "incident_attachments" (
        "incident_id",
        "created_at",
        "id"
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_attachments_uploader_user_id"
      ON "incident_attachments" (
        "uploader_user_id"
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "incident_messages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "sender_user_id" uuid NOT NULL,
        "client_message_id" uuid,
        "type" varchar(16) NOT NULL,
        "text_content" text,
        "attachment_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT "pk_incident_messages"
          PRIMARY KEY ("id"),

        CONSTRAINT "fk_incident_messages_incident"
          FOREIGN KEY ("incident_id")
          REFERENCES "incidents"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_incident_messages_sender_user"
          FOREIGN KEY ("sender_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "fk_incident_messages_attachment"
          FOREIGN KEY ("attachment_id")
          REFERENCES "incident_attachments"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "chk_incident_messages_type"
          CHECK (
            "type" IN (
              'TEXT',
              'VOICE',
              'SYSTEM'
            )
          ),

        CONSTRAINT "chk_incident_messages_shape"
          CHECK (
            (
              "type" = 'TEXT'
              AND "client_message_id" IS NOT NULL
              AND "text_content" IS NOT NULL
              AND length(btrim("text_content")) > 0
              AND char_length("text_content") <= 4000
              AND "attachment_id" IS NULL
            )
            OR
            (
              "type" = 'VOICE'
              AND "client_message_id" IS NOT NULL
              AND "text_content" IS NULL
              AND "attachment_id" IS NOT NULL
            )
            OR
            (
              "type" = 'SYSTEM'
              AND "client_message_id" IS NULL
              AND "text_content" IS NOT NULL
              AND length(btrim("text_content")) > 0
              AND char_length("text_content") <= 4000
              AND "attachment_id" IS NULL
            )
          )
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX
        "uq_incident_messages_client_request"
      ON "incident_messages" (
        "incident_id",
        "sender_user_id",
        "client_message_id"
      )
      WHERE "client_message_id" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX
        "uq_incident_messages_attachment_id"
      ON "incident_messages" (
        "attachment_id"
      )
      WHERE "attachment_id" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_messages_incident_created_at"
      ON "incident_messages" (
        "incident_id",
        "created_at",
        "id"
      )
    `);

    await queryRunner.query(`
      CREATE INDEX
        "idx_incident_messages_sender_user_id"
      ON "incident_messages" (
        "sender_user_id"
      )
    `);
  }

  public async down(
    queryRunner: QueryRunner,
  ): Promise<void> {
    await queryRunner.query(
      'DROP TABLE "incident_messages"',
    );

    await queryRunner.query(
      'DROP TABLE "incident_attachments"',
    );
  }
}
