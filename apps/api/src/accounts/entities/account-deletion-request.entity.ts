import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountDeletionStatus } from '../account.enums';
import { User } from './user.entity';

@Entity({ name: 'account_deletion_requests' })
@Check(
  'chk_account_deletion_requests_status',
  `"status" IN ('REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED')`,
)
export class AccountDeletionRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @OneToOne(
    () => User,
    (user) => user.deletionRequest,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_account_deletion_requests_user',
  })
  user!: User;

  @Column({
    type: 'varchar',
    length: 32,
    default: AccountDeletionStatus.REQUESTED,
  })
  status!: AccountDeletionStatus;

  @Column({
    name: 'requested_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  requestedAt!: Date;

  @Column({
    name: 'completed_at',
    type: 'timestamptz',
    nullable: true,
  })
  completedAt!: Date | null;

  @Column({
    name: 'failure_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  failureCode!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
