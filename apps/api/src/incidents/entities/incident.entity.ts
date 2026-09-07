import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Geometry,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import {
  IncidentLocationSource,
  IncidentStatus,
  IncidentType,
} from '../incident.enums';

@Entity({ name: 'incidents' })
@Index(
  'uq_incidents_tourist_client_request_id',
  ['touristUserId', 'clientRequestId'],
  { unique: true },
)
@Index(
  'idx_incidents_tourist_created_at',
  ['touristUserId', 'createdAt'],
)
@Index(
  'idx_incidents_status_created_at',
  ['status', 'createdAt'],
)
@Check(
  'chk_incidents_type',
  `"incident_type" IN ('SOS')`,
)
@Check(
  'chk_incidents_status',
  `"status" IN ('REPORTED', 'ACKNOWLEDGED', 'TRIAGED', 'ASSIGNED', 'RESPONDING', 'RESOLVED', 'CLOSED')`,
)
@Check(
  'chk_incidents_location_source',
  `"location_source" IS NULL OR "location_source" IN ('SOS_SUBMISSION', 'CURRENT_LOCATION')`,
)
@Check(
  'chk_incidents_location_consistency',
  `(
    (
      "location" IS NULL
      AND "location_accuracy_m" IS NULL
      AND "location_captured_at" IS NULL
      AND "location_source" IS NULL
    )
    OR
    (
      "location" IS NOT NULL
      AND "location_accuracy_m" IS NOT NULL
      AND "location_accuracy_m" >= 0
      AND "location_captured_at" IS NOT NULL
      AND "location_source" IS NOT NULL
    )
  )`,
)
@Check(
  'chk_incidents_acknowledgement_consistency',
  `(
    (
      "status" = 'REPORTED'
      AND "acknowledged_at" IS NULL
      AND "acknowledged_by_user_id" IS NULL
    )
    OR
    (
      "status" <> 'REPORTED'
      AND "acknowledged_at" IS NOT NULL
      AND "acknowledged_by_user_id" IS NOT NULL
    )
  )`,
)
@Check(
  'chk_incidents_assignment_consistency',
  `(
    (
      "status" IN ('REPORTED', 'ACKNOWLEDGED', 'TRIAGED')
      AND "assigned_responder_user_id" IS NULL
      AND "assigned_at" IS NULL
    )
    OR
    (
      "status" IN ('ASSIGNED', 'RESPONDING', 'RESOLVED', 'CLOSED')
      AND "assigned_responder_user_id" IS NOT NULL
      AND "assigned_at" IS NOT NULL
    )
  )`,
)
@Check(
  'chk_incidents_resolution_consistency',
  `(
    (
      "status" IN ('REPORTED', 'ACKNOWLEDGED', 'TRIAGED', 'ASSIGNED', 'RESPONDING')
      AND "resolved_at" IS NULL
    )
    OR
    (
      "status" IN ('RESOLVED', 'CLOSED')
      AND "resolved_at" IS NOT NULL
    )
  )`,
)
@Check(
  'chk_incidents_closure_consistency',
  `(
    ("status" <> 'CLOSED' AND "closed_at" IS NULL)
    OR
    ("status" = 'CLOSED' AND "closed_at" IS NOT NULL)
  )`,
)
@Check(
  'chk_incidents_lifecycle_timestamp_order',
  `(
    ("assigned_at" IS NULL OR "acknowledged_at" IS NULL OR "assigned_at" >= "acknowledged_at")
    AND
    ("resolved_at" IS NULL OR "assigned_at" IS NULL OR "resolved_at" >= "assigned_at")
    AND
    ("closed_at" IS NULL OR "resolved_at" IS NULL OR "closed_at" >= "resolved_at")
  )`,
)
export class Incident {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tourist_user_id',
    type: 'uuid',
  })
  touristUserId!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'tourist_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incidents_tourist_user',
  })
  touristUser!: User;

  @Column({
    name: 'client_request_id',
    type: 'uuid',
  })
  clientRequestId!: string;

  @Column({
    name: 'incident_type',
    type: 'varchar',
    length: 32,
    default: IncidentType.SOS,
  })
  incidentType!: IncidentType;

  @Column({
    type: 'varchar',
    length: 32,
    default: IncidentStatus.REPORTED,
  })
  status!: IncidentStatus;

  @Index('idx_incidents_location', {
    spatial: true,
  })
  @Column('geometry', {
    name: 'location',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  location!: Geometry | null;

  @Column({
    name: 'location_accuracy_m',
    type: 'double precision',
    nullable: true,
  })
  locationAccuracyM!: number | null;

  @Column({
    name: 'location_captured_at',
    type: 'timestamptz',
    nullable: true,
  })
  locationCapturedAt!: Date | null;

  @Column({
    name: 'location_source',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  locationSource!: IncidentLocationSource | null;

  @Column({
    name: 'acknowledged_at',
    type: 'timestamptz',
    nullable: true,
  })
  acknowledgedAt!: Date | null;

  @Column({
    name: 'acknowledged_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  acknowledgedByUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'acknowledged_by_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incidents_acknowledged_by_user',
  })
  acknowledgedByUser!: User | null;

  @Index('idx_incidents_assigned_responder_user_id')
  @Column({
    name: 'assigned_responder_user_id',
    type: 'uuid',
    nullable: true,
  })
  assignedResponderUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'assigned_responder_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incidents_assigned_responder_user',
  })
  assignedResponderUser!: User | null;

  @Column({
    name: 'assigned_at',
    type: 'timestamptz',
    nullable: true,
  })
  assignedAt!: Date | null;

  @Column({
    name: 'resolved_at',
    type: 'timestamptz',
    nullable: true,
  })
  resolvedAt!: Date | null;

  @Column({
    name: 'closed_at',
    type: 'timestamptz',
    nullable: true,
  })
  closedAt!: Date | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt!: Date;
}
