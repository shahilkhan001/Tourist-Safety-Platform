import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import {
  IncidentAttachmentMediaType,
} from '../incident-message.enums';
import { Incident } from './incident.entity';

@Entity({
  name: 'incident_attachments',
})
@Index(
  'idx_incident_attachments_incident_created_at',
  ['incidentId', 'createdAt', 'id'],
)
@Index(
  'idx_incident_attachments_uploader_user_id',
  ['uploaderUserId'],
)
@Index(
  'uq_incident_attachments_storage_key',
  ['storageKey'],
  {
    unique: true,
  },
)
@Check(
  'chk_incident_attachments_media_type',
  `"media_type" IN ('VOICE', 'IMAGE', 'VIDEO', 'DOCUMENT')`,
)
@Check(
  'chk_incident_attachments_size_positive',
  `"size_bytes" > 0`,
)
@Check(
  'chk_incident_attachments_duration_nonnegative',
  `"duration_ms" IS NULL OR "duration_ms" >= 0`,
)
export class IncidentAttachment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'incident_id',
    type: 'uuid',
  })
  incidentId!: string;

  @ManyToOne(
    () => Incident,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'incident_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_attachments_incident',
  })
  incident!: Incident;

  @Column({
    name: 'uploader_user_id',
    type: 'uuid',
  })
  uploaderUserId!: string;

  @ManyToOne(
    () => User,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'uploader_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_attachments_uploader_user',
  })
  uploaderUser!: User;

  @Column({
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey!: string;

  @Column({
    name: 'media_type',
    type: 'varchar',
    length: 32,
  })
  mediaType!: IncidentAttachmentMediaType;

  @Column({
    name: 'mime_type',
    type: 'varchar',
    length: 160,
  })
  mimeType!: string;

  @Column({
    name: 'size_bytes',
    type: 'bigint',
  })
  sizeBytes!: string;

  @Column({
    name: 'duration_ms',
    type: 'integer',
    nullable: true,
  })
  durationMs!: number | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;

  @Column({
    name: 'deleted_at',
    type: 'timestamptz',
    nullable: true,
  })
  deletedAt!: Date | null;
}
