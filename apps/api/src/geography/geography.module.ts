import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { AuthModule } from '../auth/auth.module';
import { CoverageRegion } from './entities/coverage-region.entity';
import { RiskZone } from './entities/risk-zone.entity';
import { GeographyController } from './geography.controller';
import { GeographyService } from './geography.service';
import { RiskZoneManagementController } from './risk-zone-management.controller';
import { RiskZoneManagementService } from './risk-zone-management.service';

@Module({
  imports: [
    AuthModule,
    AccountsModule,
    TypeOrmModule.forFeature([
      CoverageRegion,
      RiskZone,
    ]),
  ],
  controllers: [
    GeographyController,
    RiskZoneManagementController,
  ],
  providers: [
    GeographyService,
    RiskZoneManagementService,
  ],
  exports: [
    GeographyService,
    RiskZoneManagementService,
  ],
})
export class GeographyModule {}
