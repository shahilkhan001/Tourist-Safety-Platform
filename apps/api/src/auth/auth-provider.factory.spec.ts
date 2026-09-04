import { ConfigService } from '@nestjs/config';
import { createAuthProvider } from './auth-provider.factory';
import { SupabaseAuthProvider } from './supabase/supabase-auth.provider';

describe('createAuthProvider', () => {
  it('returns null when Supabase Auth is intentionally unconfigured', () => {
    const configService = new ConfigService({});

    expect(createAuthProvider(configService)).toBeNull();
  });

  it('creates a Supabase provider from verification configuration', () => {
    const configService = new ConfigService({
      SUPABASE_URL: 'https://example-project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
    });

    expect(
      createAuthProvider(configService),
    ).toBeInstanceOf(SupabaseAuthProvider);
  });

  it('accepts the optional server-only secret key', () => {
    const configService = new ConfigService({
      SUPABASE_URL: 'https://example-project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
      SUPABASE_SECRET_KEY: 'test-server-only-secret-key',
    });

    expect(
      createAuthProvider(configService),
    ).toBeInstanceOf(SupabaseAuthProvider);
  });

  it('rejects a URL without a publishable key', () => {
    const configService = new ConfigService({
      SUPABASE_URL: 'https://example-project.supabase.co',
    });

    expect(() =>
      createAuthProvider(configService),
    ).toThrow('Supabase Auth configuration is incomplete.');
  });

  it('rejects a publishable key without a URL', () => {
    const configService = new ConfigService({
      SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
    });

    expect(() =>
      createAuthProvider(configService),
    ).toThrow('Supabase Auth configuration is incomplete.');
  });
});
