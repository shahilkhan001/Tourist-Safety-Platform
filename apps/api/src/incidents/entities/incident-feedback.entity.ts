import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { User } from '../../accounts/entities/user.entity';
import { Incident } from './incident.entity';

@Entity({ name: 'incident_feedbacks' })
@Check(
  'chk_incident_feedbacks_rating',
  `"rating" >= 1 AND "rating" <= 5`,
)
@Check(
  'chk_incident_feedbacks_comment',
  `"comment" IS NULL OR (length(btrim("comment")) > 0 AND char_length("comment") <= 2000)`,
)
export class IncidentFeedback {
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
      'fk_incident_feedbacks_incident',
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
      'fk_incident_feedbacks_tourist_user',
  })
  touristUser!: User;

  @Column({
    type: 'smallint',
  })
  rating!: number;

  @Column({
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
