import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AccountDeletionService } from './account-deletion.service';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { ApplicationRoleGuard } from './application-role.guard';
import { ApplicationUserGuard } from './application-user.guard';
import { EmergencyContact } from './entities/emergency-contact.entity';
import { TouristProfile } from './entities/tourist-profile.entity';
import { User } from './entities/user.entity';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      User,
      TouristProfile,
      EmergencyContact,
    ]),
  ],
  controllers: [AccountsController],
  providers: [
    AccountsService,
    AccountDeletionService,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  ],
  exports: [
    AccountsService,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  ],
})
export class AccountsModule {}
