import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AUTH_PROVIDER } from './auth.constants';
import { createAuthProvider } from './auth-provider.factory';
import { ProviderAuthGuard } from './provider-auth.guard';
import { RecentPasswordAuthGuard } from './recent-password-auth.guard';

@Module({
  providers: [
    {
      provide: AUTH_PROVIDER,
      inject: [ConfigService],
      useFactory: createAuthProvider,
    },
    ProviderAuthGuard,
    RecentPasswordAuthGuard,
  ],
  exports: [
    AUTH_PROVIDER,
    ProviderAuthGuard,
    RecentPasswordAuthGuard,
  ],
})
export class AuthModule {}
