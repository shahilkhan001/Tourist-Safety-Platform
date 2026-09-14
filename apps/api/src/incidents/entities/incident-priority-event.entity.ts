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
import type {
  IncidentPriorityReason,
} from '../incident-priority.engine';
import {
  IncidentPriority,  IncidentPriorityEventType,
  IncidentPriorityTrigger,
} from '../incident.enums';
import { Incident } from './incident.entity';

@Entity({ name: 'incident_priority_events' })
@Index(
  'idx_incident_priority_events_incident_created_at',
  ['incidentId', 'createdAt'],
)
@Check(
  'chk_incident_priority_events_type',
  `"event_type" IN ('EVALUATED', 'OVERRIDE_SET', 'OVERRIDE_CLEARED')`,
)
@Check(
  'chk_incident_priority_events_trigger',
  `"trigger" IN ('SOS_CREATED', 'RISK_ZONE_CHANGED', 'OPERATOR_OVERRIDE', 'OVERRIDE_CLEARED', 'MANUAL_RECALCULATION')`,
)
@Check(
  'chk_incident_priority_events_computed_priority',
  `"computed_priority" IN ('CRITICAL', 'HIGH', 'MEDIUM', 'STANDARD', 'UNKNOWN')`,
)
@Check(
  'chk_incident_priority_events_effective_priority',
  `"effective_priority" IN ('CRITICAL', 'HIGH', 'MEDIUM', 'STANDARD', 'UNKNOWN')`,
)
@Check(
  'chk_incident_priority_events_override_priority',
  `"override_priority" IS NULL OR "override_priority" IN ('CRITICAL', 'HIGH', 'MEDIUM', 'STANDARD', 'UNKNOWN')`,
)
@Check(
  'chk_incident_priority_events_evidence_shape',
  `jsonb_typeof("reasons") = 'array' AND jsonb_typeof("signals") = 'array'`,
)
@Check(
  'chk_incident_priority_events_operator_action',
  `(
    "event_type" = 'EVALUATED'
    OR
    (
      "actor_user_id" IS NOT NULL
      AND "action_reason" IS NOT NULL
    )
  )`,
)
@Check(
  'chk_incident_priority_events_override_event_shape',
  `(
    "event_type" NOT IN ('OVERRIDE_SET', 'OVERRIDE_CLEARED')
    OR
    (
      "event_type" = 'OVERRIDE_SET'
      AND "override_priority" IS NOT NULL
    )
    OR
    (
      "event_type" = 'OVERRIDE_CLEARED'
      AND "override_priority" IS NULL
    )
  )`,
)
@Check(
  'chk_incident_priority_events_event_trigger_consistency',
  `(
    (
      "event_type" = 'EVALUATED'
      AND "trigger" IN (
        'SOS_CREATED',
        'RISK_ZONE_CHANGED',
        'MANUAL_RECALCULATION'
      )
    )
    OR
    (
      "event_type" = 'OVERRIDE_SET'
      AND "trigger" = 'OPERATOR_OVERRIDE'
    )
    OR
    (
      "event_type" = 'OVERRIDE_CLEARED'
      AND "trigger" = 'OVERRIDE_CLEARED'
    )
  )`,
)
@Check(
  'chk_incident_priority_events_effective_consistency',
  `"effective_priority" = COALESCE("override_priority", "computed_priority")`,
)
@Check(
  'chk_incident_priority_events_ruleset_consistency',
  `"event_type" <> 'EVALUATED' OR "ruleset_version" IS NOT NULL`,
)
export class IncidentPriorityEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'incident_id',
    type: 'uuid',
  })
  incidentId!: string;

  @ManyToOne(() => Incident, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'incident_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_priority_events_incident',
  })
  incident!: Incident;

  @Column({
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: IncidentPriorityEventType;

  @Column({
    type: 'varchar',
    length: 40,
  })
  trigger!: IncidentPriorityTrigger;

  @Index(
    'idx_incident_priority_events_actor_user_id',
  )
  @Column({
    name: 'actor_user_id',
    type: 'uuid',
    nullable: true,
  })
  actorUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'actor_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_priority_events_actor_user',
  })
  actorUser!: User | null;

  @Column({
    name: 'computed_priority',
    type: 'varchar',
    length: 16,
  })
  computedPriority!: IncidentPriority;

  @Column({
    name: 'effective_priority',
    type: 'varchar',
    length: 16,
  })
  effectivePriority!: IncidentPriority;

  @Column({
    type: 'jsonb',
  })
  reasons!: IncidentPriorityReason[];

  @Column({
    type: 'jsonb',
  })
  signals!: Record<string, unknown>[];

  @Column({
    name: 'ruleset_version',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  rulesetVersion!: string | null;

  @Column({
    name: 'override_priority',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  overridePriority!: IncidentPriority | null;

  @Column({
    name: 'action_reason',
    type: 'text',
    nullable: true,
  })
  actionReason!: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
