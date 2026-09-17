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
import { Incident } from '../../incidents/entities/incident.entity';
import { ResponderAssignmentState } from '../responder.enums';

@Entity({ name: 'responder_assignments' })
@Index(
  'idx_responder_assignments_incident_created',
  ['incidentId', 'createdAt'],
)
@Index(
  'idx_responder_assignments_responder_created',
  ['responderUserId', 'createdAt'],
)
@Index(
  'uq_responder_assignments_open_incident',
  ['incidentId'],
  {
    unique: true,
    where:
      `"state" IN ('ASSIGNED', 'RESPONDING')`,
  },
)
@Check(
  'chk_responder_assignments_state',
  `"state" IN ('ASSIGNED', 'RESPONDING', 'COMPLETED', 'REASSIGNED')`,
)
@Check(
  'chk_responder_assignments_state_timestamps',
  `(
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
  )`,
)
@Check(
  'chk_responder_assignments_actor_timestamps',
  `(
    (
      ("responding_at" IS NULL AND "responding_by_user_id" IS NULL)
      OR
      ("responding_at" IS NOT NULL AND "responding_by_user_id" IS NOT NULL)
    )
    AND
    (
      ("completed_at" IS NULL AND "completed_by_user_id" IS NULL)
      OR
      ("completed_at" IS NOT NULL AND "completed_by_user_id" IS NOT NULL)
    )
    AND
    (
      ("reassigned_at" IS NULL AND "reassigned_by_user_id" IS NULL)
      OR
      ("reassigned_at" IS NOT NULL AND "reassigned_by_user_id" IS NOT NULL)
    )
  )`,
)
@Check(
  'chk_responder_assignments_timestamp_order',
  `(
    ("responding_at" IS NULL OR "responding_at" >= "assigned_at")
    AND
    ("completed_at" IS NULL OR "completed_at" >= "assigned_at")
    AND
    ("reassigned_at" IS NULL OR "reassigned_at" >= "assigned_at")
  )`,
)
export class ResponderAssignment {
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
      'fk_responder_assignments_incident',
  })
  incident!: Incident;

  @Column({
    name: 'responder_user_id',
    type: 'uuid',
  })
  responderUserId!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'responder_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_responder_assignments_responder',
  })
  responderUser!: User;

  @Column({
    name: 'assigned_by_user_id',
    type: 'uuid',
  })
  assignedByUserId!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'assigned_by_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_responder_assignments_assigned_by',
  })
  assignedByUser!: User;

  @Column({
    type: 'varchar',
    length: 32,
  })
  state!: ResponderAssignmentState;

  @Column({
    name: 'assignment_note',
    type: 'varchar',
    length: 2000,
    nullable: true,
  })
  assignmentNote!: string | null;

  @Column({
    name: 'assigned_at',
    type: 'timestamptz',
  })
  assignedAt!: Date;

  @Column({
    name: 'responding_at',
    type: 'timestamptz',
    nullable: true,
  })
  respondingAt!: Date | null;

  @Column({
    name: 'responding_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  respondingByUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'responding_by_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_responder_assignments_responding_by',
  })
  respondingByUser!: User | null;

  @Column({
    name: 'responding_note',
    type: 'varchar',
    length: 2000,
    nullable: true,
  })
  respondingNote!: string | null;

  @Column({
    name: 'completed_at',
    type: 'timestamptz',
    nullable: true,
  })
  completedAt!: Date | null;

  @Column({
    name: 'completed_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  completedByUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'completed_by_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_responder_assignments_completed_by',
  })
  completedByUser!: User | null;

  @Column({
    name: 'completion_note',
    type: 'varchar',
    length: 2000,
    nullable: true,
  })
  completionNote!: string | null;

  @Column({
    name: 'reassigned_at',
    type: 'timestamptz',
    nullable: true,
  })
  reassignedAt!: Date | null;

  @Column({
    name: 'reassigned_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  reassignedByUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'reassigned_by_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_responder_assignments_reassigned_by',
  })
  reassignedByUser!: User | null;

  @Column({
    name: 'reassignment_note',
    type: 'varchar',
    length: 2000,
    nullable: true,
  })
  reassignmentNote!: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
