import type { ConfigService } from '@nestjs/config';
import type { AuthProvider } from './auth-provider';
import { SupabaseAuthProvider } from './supabase/supabase-auth.provider';

export function createAuthProvider(
  configService: ConfigService,
): AuthProvider | null {
  const url = configService.get<string>('SUPABASE_URL');
  const publishableKey = configService.get<string>(
    'SUPABASE_PUBLISHABLE_KEY',
  );

  if (!url && !publishableKey) {
    return null;
  }

  if (!url || !publishableKey) {
    throw new Error(
      'Supabase Auth configuration is incomplete.',
    );
  }

  return new SupabaseAuthProvider({
    url,
    publishableKey,
    secretKey: configService.get<string>(
      'SUPABASE_SECRET_KEY',
    ),
  });
}
