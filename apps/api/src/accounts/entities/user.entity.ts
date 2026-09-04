import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  UserRole,
  UserStatus,
} from '../account.enums';
import { AccountDeletionRequest } from './account-deletion-request.entity';
import { TouristProfile } from './tourist-profile.entity';

@Entity({ name: 'users' })
@Check(
  'chk_users_role',
  `"role" IN ('TOURIST', 'SOC_OPERATOR', 'SOC_SUPERVISOR', 'RESPONDER')`,
)
@Check(
  'chk_users_status',
  `"status" IN ('ACTIVE', 'DISABLED', 'DELETION_PENDING', 'DELETED')`,
)
@Check(
  'chk_users_deleted_at_status',
  `(("status" = 'DELETED' AND "deleted_at" IS NOT NULL) OR ("status" <> 'DELETED' AND "deleted_at" IS NULL))`,
)
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('uq_users_auth_user_id', { unique: true })
  @Column({ name: 'auth_user_id', type: 'uuid' })
  authUserId!: string;

  @Column({
    type: 'varchar',
    length: 32,
    default: UserRole.TOURIST,
  })
  role!: UserRole;

  @Column({
    type: 'varchar',
    length: 32,
    default: UserStatus.ACTIVE,
  })
  status!: UserStatus;

  @Column({
    name: 'deleted_at',
    type: 'timestamptz',
    nullable: true,
  })
  deletedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(
    () => TouristProfile,
    (profile) => profile.user,
  )
  touristProfile!: TouristProfile | null;

  @OneToOne(
    () => AccountDeletionRequest,
    (request) => request.user,
  )
  deletionRequest!: AccountDeletionRequest | null;
}
