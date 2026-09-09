import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { User } from '../accounts/entities/user.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { CurrentLocation } from '../location/entities/current-location.entity';
import { RealtimeModule } from '../realtime/realtime.module';
import { RealtimeIncidentDeliveryPublisher } from '../realtime/realtime-incident-delivery.publisher';
import { Incident } from './entities/incident.entity';
import { IncidentStatusEvent } from './entities/incident-status-event.entity';
import {
  IncidentDeliveryPublisher,
} from './incident-delivery.publisher';
import { IncidentsService } from './incidents.service';
import { SocIncidentsController } from './soc-incidents.controller';
import { SocRespondersController } from './soc-responders.controller';
import { TouristIncidentsController } from './tourist-incidents.controller';
import { SosController } from './sos.controller';

@Module({
  imports: [
    AuthModule,
    AccountsModule,
    RealtimeModule,
    TypeOrmModule.forFeature([
      Incident,
      IncidentStatusEvent,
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
  ],
  providers: [
    IncidentsService,
    {
      provide:
        IncidentDeliveryPublisher,
      useExisting:
        RealtimeIncidentDeliveryPublisher,
    },
  ],
  exports: [
    IncidentsService,
    IncidentDeliveryPublisher,
  ],
})
export class IncidentsModule {}
