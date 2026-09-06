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
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import { RiskZone } from '../../geography/entities/risk-zone.entity';
import { GeofenceState } from '../location.enums';

@Entity({ name: 'tourist_zone_states' })
@Check(
  'chk_tourist_zone_states_state',
  `"state" IN ('OUTSIDE', 'APPROACHING', 'INSIDE')`,
)
@Index(
  'uq_tourist_zone_states_user_zone',
  ['touristUserId', 'riskZoneId'],
  { unique: true },
)
export class TouristZoneState {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_tourist_zone_states_tourist_user_id')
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
      'fk_tourist_zone_states_tourist_user',
  })
  touristUser!: User;

  @Index('idx_tourist_zone_states_risk_zone_id')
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
      'fk_tourist_zone_states_risk_zone',
  })
  riskZone!: RiskZone;

  @Column({
    type: 'varchar',
    length: 24,
  })
  state!: GeofenceState;

  @Column({
    name: 'last_transition_at',
    type: 'timestamptz',
  })
  lastTransitionAt!: Date;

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
