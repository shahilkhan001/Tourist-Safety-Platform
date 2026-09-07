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
import { Incident } from './incident.entity';
import { IncidentStatus } from '../incident.enums';

@Entity({ name: 'incident_status_events' })
@Index(
  'idx_incident_status_events_incident_created_at',
  ['incidentId', 'createdAt'],
)
@Check(
  'chk_incident_status_events_previous_status',
  `"previous_status" IS NULL OR "previous_status" IN ('REPORTED', 'ACKNOWLEDGED', 'TRIAGED', 'ASSIGNED', 'RESPONDING', 'RESOLVED', 'CLOSED')`,
)
@Check(
  'chk_incident_status_events_new_status',
  `"new_status" IN ('REPORTED', 'ACKNOWLEDGED', 'TRIAGED', 'ASSIGNED', 'RESPONDING', 'RESOLVED', 'CLOSED')`,
)
@Check(
  'chk_incident_status_events_transition_shape',
  `(
    (
      "previous_status" IS NULL
      AND "new_status" = 'REPORTED'
    )
    OR
    (
      "previous_status" IS NOT NULL
      AND "previous_status" <> "new_status"
    )
  )`,
)
export class IncidentStatusEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'incident_id',
    type: 'uuid',
  })
  incidentId!: string;

  @ManyToOne(() => Incident, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'incident_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_status_events_incident',
  })
  incident!: Incident;

  @Index('idx_incident_status_events_actor_user_id')
  @Column({
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'actor_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_status_events_actor_user',
  })
  actorUser!: User;

  @Column({
    name: 'previous_status',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  previousStatus!: IncidentStatus | null;

  @Column({
    name: 'new_status',
    type: 'varchar',
    length: 32,
  })
  newStatus!: IncidentStatus;

  @Column({
    type: 'text',
    nullable: true,
  })
  note!: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
