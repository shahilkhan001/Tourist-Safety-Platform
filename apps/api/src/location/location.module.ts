import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { AuthModule } from '../auth/auth.module';
import { LocationController } from './location.controller';
import { LocationService } from './location.service';

@Module({
  imports: [
    AuthModule,
    AccountsModule,
  ],
  controllers: [
    LocationController,
  ],
  providers: [
    LocationService,
  ],
  exports: [
    LocationService,
  ],
})
export class LocationModule {}
