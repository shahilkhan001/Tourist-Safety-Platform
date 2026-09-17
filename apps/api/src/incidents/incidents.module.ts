import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { User } from '../accounts/entities/user.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { GeographyModule } from '../geography/geography.module';
import {
  RiskZoneManagementController,
} from '../geography/risk-zone-management.controller';
import { CurrentLocation } from '../location/entities/current-location.entity';
import { RealtimeModule } from '../realtime/realtime.module';
import { RealtimeIncidentDeliveryPublisher } from '../realtime/realtime-incident-delivery.publisher';
import { ResponderAssignment } from '../responders/entities/responder-assignment.entity';
import { ResponderProfile } from '../responders/entities/responder-profile.entity';
import { StorageModule } from '../storage/storage.module';
import { IncidentAttachment } from './entities/incident-attachment.entity';
import { IncidentFeedback } from './entities/incident-feedback.entity';
import { IncidentFeedbackDismissal } from './entities/incident-feedback-dismissal.entity';
import { IncidentMessage } from './entities/incident-message.entity';
import { IncidentPriorityEvent } from './entities/incident-priority-event.entity';
import { Incident } from './entities/incident.entity';
import { IncidentStatusEvent } from './entities/incident-status-event.entity';
import {
  IncidentDeliveryPublisher,
} from './incident-delivery.publisher';
import { IncidentMessagesController } from './incident-messages.controller';
import { IncidentMessagesService } from './incident-messages.service';
import { IncidentPriorityService } from './incident-priority.service';
import { IncidentsService } from './incidents.service';
import {
  parseVoiceAudioMetadataWithMusicMetadata,
  VOICE_AUDIO_METADATA_PARSER,
  VoiceIncidentMediaValidator,
} from './voice-incident-media.validator';
import { SocIncidentsController } from './soc-incidents.controller';
import { SocRespondersController } from './soc-responders.controller';
import { TouristIncidentsController } from './tourist-incidents.controller';
import { SosController } from './sos.controller';

@Module({
  imports: [
    AuthModule,
    AccountsModule,
    GeographyModule,
    RealtimeModule,
    StorageModule,
    TypeOrmModule.forFeature([
      Incident,
      IncidentStatusEvent,
      IncidentPriorityEvent,
      IncidentMessage,
      IncidentAttachment,
      IncidentFeedback,
      IncidentFeedbackDismissal,
      ResponderProfile,
      ResponderAssignment,
      User,
      CurrentLocation,
      AuditLog,
    ]),
  ],
  controllers: [
    SosController,
    TouristIncidentsController,
    SocIncidentsController,
    SocRespondersController,
    RiskZoneManagementController,
    IncidentMessagesController,
  ],
  providers: [
    IncidentsService,
    IncidentPriorityService,
    IncidentMessagesService,
    {
      provide:
        VOICE_AUDIO_METADATA_PARSER,
      useValue:
        parseVoiceAudioMetadataWithMusicMetadata,
    },
    VoiceIncidentMediaValidator,
    {
      provide:
        IncidentDeliveryPublisher,
      useExisting:
        RealtimeIncidentDeliveryPublisher,
    },
  ],
  exports: [
    IncidentsService,
    IncidentPriorityService,
    IncidentDeliveryPublisher,
  ],
})
export class IncidentsModule {}
