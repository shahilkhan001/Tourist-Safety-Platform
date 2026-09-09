import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { AuthModule } from '../auth/auth.module';
import { Incident } from '../incidents/entities/incident.entity';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeIncidentDeliveryPublisher } from './realtime-incident-delivery.publisher';

@Module({
  imports: [
    AuthModule,
    AccountsModule,
    TypeOrmModule.forFeature([
      Incident,
    ]),
  ],
  providers: [
    RealtimeGateway,
    RealtimeIncidentDeliveryPublisher,
  ],
  exports: [
    RealtimeGateway,
    RealtimeIncidentDeliveryPublisher,
  ],
})
export class RealtimeModule {}
