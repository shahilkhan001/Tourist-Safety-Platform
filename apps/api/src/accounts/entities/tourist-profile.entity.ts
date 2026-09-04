import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EmergencyContact } from './emergency-contact.entity';
import { User } from './user.entity';

@Entity({ name: 'tourist_profiles' })
export class TouristProfile {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @OneToOne(
    () => User,
    (user) => user.touristProfile,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({
    name: 'user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_tourist_profiles_user',
  })
  user!: User;

  @Column({
    name: 'full_name',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  fullName!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(
    () => EmergencyContact,
    (contact) => contact.touristProfile,
  )
  emergencyContacts!: EmergencyContact[];
}
