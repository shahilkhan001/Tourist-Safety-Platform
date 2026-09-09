import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TouristProfile } from './tourist-profile.entity';

@Entity({ name: 'emergency_contacts' })
export class EmergencyContact {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_emergency_contacts_tourist_user_id')
  @Column({ name: 'tourist_user_id', type: 'uuid' })
  touristUserId!: string;

  @ManyToOne(
    () => TouristProfile,
    (profile) => profile.emergencyContacts,
    {
      nullable: false,
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({
    name: 'tourist_user_id',
    referencedColumnName: 'userId',
    foreignKeyConstraintName: 'fk_emergency_contacts_tourist_profile',
  })
  touristProfile!: TouristProfile;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({
    type: 'varchar',
    length: 80,
    nullable: true,
  })
  relationship!: string | null;

  @Column({
    name: 'phone_number',
    type: 'varchar',
    length: 32,
  })
  phoneNumber!: string;

  @Column({
    type: 'varchar',
    length: 320,
    nullable: true,
  })
  email!: string | null;

  @Column({
    name: 'sort_order',
    type: 'integer',
    default: 0,
  })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
