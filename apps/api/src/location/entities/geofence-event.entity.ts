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
import { RiskZone } from '../../geography/entities/risk-zone.entity';
import {
  GeofenceEventType,
  GeofenceState,
} from '../location.enums';

@Entity({ name: 'geofence_events' })
@Check(
  'chk_geofence_events_type',
  `"event_type" IN ('APPROACH_STARTED', 'ENTERED', 'EXITED', 'WARNING_SENT')`,
)
@Check(
  'chk_geofence_events_from_state',
  `"from_state" IN ('OUTSIDE', 'APPROACHING', 'INSIDE')`,
)
@Check(
  'chk_geofence_events_to_state',
  `"to_state" IN ('OUTSIDE', 'APPROACHING', 'INSIDE')`,
)
@Index(
  'idx_geofence_events_tourist_created_at',
  ['touristUserId', 'createdAt'],
)
@Index(
  'idx_geofence_events_risk_zone_created_at',
  ['riskZoneId', 'createdAt'],
)
export class GeofenceEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tourist_user_id',
    type: 'uuid',
  })
  touristUserId!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tourist_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_geofence_events_tourist_user',
  })
  touristUser!: User;

  @Column({
    name: 'risk_zone_id',
    type: 'uuid',
  })
  riskZoneId!: string;

  @ManyToOne(() => RiskZone, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'risk_zone_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_geofence_events_risk_zone',
  })
  riskZone!: RiskZone;

  @Column({
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: GeofenceEventType;

  @Column({
    name: 'from_state',
    type: 'varchar',
    length: 24,
  })
  fromState!: GeofenceState;

  @Column({
    name: 'to_state',
    type: 'varchar',
    length: 24,
  })
  toState!: GeofenceState;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
