import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  type Geometry,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import { LocationSource } from '../location.enums';

@Entity({ name: 'current_locations' })
@Check(
  'chk_current_locations_accuracy_nonnegative',
  `"accuracy_m" >= 0`,
)
@Check(
  'chk_current_locations_source',
  `"source" IN ('BROWSER_GEOLOCATION')`,
)
export class CurrentLocation {
  @PrimaryColumn({
    name: 'tourist_user_id',
    type: 'uuid',
  })
  touristUserId!: string;

  @OneToOne(() => User, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tourist_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_current_locations_tourist_user',
  })
  touristUser!: User;

  @Index('idx_current_locations_geometry', {
    spatial: true,
  })
  @Column('geometry', {
    spatialFeatureType: 'Point',
    srid: 4326,
  })
  geometry!: Geometry;

  @Column({
    name: 'accuracy_m',
    type: 'double precision',
  })
  accuracyM!: number;

  @Column({
    name: 'captured_at',
    type: 'timestamptz',
  })
  capturedAt!: Date;

  @Column({
    name: 'received_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  receivedAt!: Date;

  @Column({
    type: 'varchar',
    length: 32,
  })
  source!: LocationSource;
}
