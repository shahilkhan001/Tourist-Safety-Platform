import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import {
  IncidentMessageType,
} from '../incident-message.enums';
import { IncidentAttachment } from './incident-attachment.entity';
import { Incident } from './incident.entity';

@Entity({
  name: 'incident_messages',
})
@Index(
  'idx_incident_messages_incident_created_at',
  ['incidentId', 'createdAt', 'id'],
)
@Index(
  'idx_incident_messages_sender_user_id',
  ['senderUserId'],
)
@Index(
  'uq_incident_messages_client_request',
  [
    'incidentId',
    'senderUserId',
    'clientMessageId',
  ],
  {
    unique: true,
    where:
      '"client_message_id" IS NOT NULL',
  },
)
@Index(
  'uq_incident_messages_attachment_id',
  ['attachmentId'],
  {
    unique: true,
    where:
      '"attachment_id" IS NOT NULL',
  },
)
@Check(
  'chk_incident_messages_type',
  `"type" IN ('TEXT', 'VOICE', 'SYSTEM')`,
)
@Check(
  'chk_incident_messages_shape',
  `(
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
  )`,
)
export class IncidentMessage {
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
      'fk_incident_messages_incident',
  })
  incident!: Incident;

  @Column({
    name: 'sender_user_id',
    type: 'uuid',
  })
  senderUserId!: string;

  @ManyToOne(
    () => User,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'sender_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_messages_sender_user',
  })
  senderUser!: User;

  @Column({
    name: 'client_message_id',
    type: 'uuid',
    nullable: true,
  })
  clientMessageId!: string | null;

  @Column({
    type: 'varchar',
    length: 16,
  })
  type!: IncidentMessageType;

  @Column({
    name: 'text_content',
    type: 'text',
    nullable: true,
  })
  textContent!: string | null;

  @Column({
    name: 'attachment_id',
    type: 'uuid',
    nullable: true,
  })
  attachmentId!: string | null;

  @OneToOne(
    () => IncidentAttachment,
    {
      nullable: true,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'attachment_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_messages_attachment',
  })
  attachment!: IncidentAttachment | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
