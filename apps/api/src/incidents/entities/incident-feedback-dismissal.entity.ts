import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import { Incident } from './incident.entity';

@Entity({
  name: 'incident_feedback_dismissals',
})
export class IncidentFeedbackDismissal {
  @PrimaryColumn({
    name: 'incident_id',
    type: 'uuid',
  })
  incidentId!: string;

  @ManyToOne(() => Incident, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'incident_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_feedback_dismissals_incident',
  })
  incident!: Incident;

  @Column({
    name: 'tourist_user_id',
    type: 'uuid',
  })
  touristUserId!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'tourist_user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName:
      'fk_incident_feedback_dismissals_tourist_user',
  })
  touristUser!: User;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
