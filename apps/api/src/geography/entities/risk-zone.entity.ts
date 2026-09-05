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
  RiskZoneCategory,
  RiskZoneSeverity,
} from '../geography.enums';
import { CoverageRegion } from './coverage-region.entity';

@Entity({ name: 'risk_zones' })
@Check(
  'chk_risk_zones_category',
  `"category" IN ('LANDSLIDE', 'FLOOD', 'ROAD_CLOSURE', 'RESTRICTED_AREA', 'HIGH_ALTITUDE', 'SEVERE_WEATHER', 'CROWD', 'OTHER')`,
)
@Check(
  'chk_risk_zones_severity',
  `"severity" IN ('LOW', 'MODERATE', 'HIGH', 'EXTREME')`,
)
@Check(
  'chk_risk_zones_warning_distance_nonnegative',
  `"warning_distance_m" IS NULL OR "warning_distance_m" >= 0`,
)
@Check(
  'chk_risk_zones_validity_period',
  `"valid_from" IS NULL OR "valid_until" IS NULL OR "valid_until" > "valid_from"`,
)
export class RiskZone {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_risk_zones_coverage_region_id')
  @Column({ name: 'coverage_region_id', type: 'uuid' })
  coverageRegionId!: string;

  @ManyToOne(
    () => CoverageRegion,
    (coverageRegion) => coverageRegion.riskZones,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'coverage_region_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_risk_zones_coverage_region',
  })
  coverageRegion!: CoverageRegion;

  @Index('idx_risk_zones_created_by_user_id')
  @Column({
    name: 'created_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  createdByUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'created_by_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_risk_zones_created_by_user',
  })
  createdByUser!: User | null;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 64 })
  category!: RiskZoneCategory;

  // Geographic zone severity is intentionally separate from incident priority.
  @Column({ type: 'varchar', length: 32 })
  severity!: RiskZoneSeverity;

  @Index('idx_risk_zones_geometry', { spatial: true })
  @Column('geometry', {
    spatialFeatureType: 'MultiPolygon',
    srid: 4326,
  })
  geometry!: Geometry;

  @Column({
    name: 'warning_distance_m',
    type: 'integer',
    nullable: true,
  })
  warningDistanceM!: number | null;

  @Column({ name: 'advisory_text', type: 'text', nullable: true })
  advisoryText!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  source!: string | null;

  @Column({ name: 'source_reference', type: 'text', nullable: true })
  sourceReference!: string | null;

  @Column({ name: 'is_synthetic', type: 'boolean' })
  isSynthetic!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'valid_from', type: 'timestamptz', nullable: true })
  validFrom!: Date | null;

  @Column({ name: 'valid_until', type: 'timestamptz', nullable: true })
  validUntil!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
