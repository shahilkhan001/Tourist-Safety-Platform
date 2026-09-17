import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import { ResponderAvailability } from '../responder.enums';

@Entity({ name: 'responder_profiles' })
@Check(
  'chk_responder_profiles_availability',
  `"availability" IN ('AVAILABLE', 'UNAVAILABLE')`,
)
export class ResponderProfile {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @OneToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_responder_profiles_user',
  })
  user!: User;

  @Column({
    name: 'display_name',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  displayName!: string | null;

  @Column({
    name: 'team_label',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  teamLabel!: string | null;

  @Column({
    type: 'varchar',
    length: 32,
    default: ResponderAvailability.AVAILABLE,
  })
  availability!: ResponderAvailability;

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
