import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Geometry,
} from 'typeorm';
import { RiskZone } from './risk-zone.entity';

@Entity({ name: 'coverage_regions' })
export class CoverageRegion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  state!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  district!: string | null;

  // The exact domain is intentionally deferred until Stage 5.
  @Column({ name: 'coverage_type', type: 'varchar', length: 80 })
  coverageType!: string;

  @Index('idx_coverage_regions_geometry', { spatial: true })
  @Column('geometry', {
    spatialFeatureType: 'MultiPolygon',
    srid: 4326,
  })
  geometry!: Geometry;

  @Column({ name: 'source_metadata', type: 'jsonb', nullable: true })
  sourceMetadata!: Record<string, unknown> | null;

  @Column({ name: 'source_updated_at', type: 'timestamptz', nullable: true })
  sourceUpdatedAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => RiskZone, (riskZone) => riskZone.coverageRegion)
  riskZones!: RiskZone[];
}
