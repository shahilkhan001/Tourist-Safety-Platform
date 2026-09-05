import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';

@Entity({ name: 'audit_logs' })
@Index(
  'idx_audit_logs_resource',
  ['resourceType', 'resourceId'],
)
@Index(
  'idx_audit_logs_created_at',
  ['createdAt'],
)
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_audit_logs_actor_user_id')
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
      'fk_audit_logs_actor_user',
  })
  actorUser!: User;

  @Column({
    type: 'varchar',
    length: 80,
  })
  action!: string;

  @Column({
    name: 'resource_type',
    type: 'varchar',
    length: 80,
  })
  resourceType!: string;

  @Column({
    name: 'resource_id',
    type: 'varchar',
    length: 128,
  })
  resourceId!: string;

  @Column({
    type: 'jsonb',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
