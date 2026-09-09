import type { SupabaseClient } from '@supabase/supabase-js';
import { AuthProviderError, AuthProviderErrorCode } from '../auth-provider';
import {
  SupabaseAuthProvider,
  type SupabaseAuthProviderConfig,
} from './supabase-auth.provider';

const authUserId = '5f2d403c-cc22-4a99-92be-4d7c278bbf39';

const config: SupabaseAuthProviderConfig = {
  url: 'https://example-project.supabase.co',
  publishableKey: 'test-publishable-key',
};

function createFactory(
  verifierClient: SupabaseClient,
  adminClient?: SupabaseClient,
) {
  const factory = jest.fn().mockReturnValueOnce(verifierClient);

  if (adminClient) {
    factory.mockReturnValueOnce(adminClient);
  }

  return factory;
}

function createVerifierClient(result: unknown): SupabaseClient {
  return {
    auth: {
      getClaims: jest.fn().mockResolvedValue(result),
    },
  } as unknown as SupabaseClient;
}

function createAdminClient(result: unknown): SupabaseClient {
  return {
    auth: {
      admin: {
        deleteUser: jest.fn().mockResolvedValue(result),
      },
    },
  } as unknown as SupabaseClient;
}

describe('SupabaseAuthProvider', () => {
  it('creates a server verifier client with session persistence disabled', () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });
    const factory = createFactory(verifierClient);

    new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith(config.url, config.publishableKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  });

  it('creates a separate server-only admin client when a secret is configured', () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });
    const adminClient = createAdminClient({
      data: { user: null },
      error: null,
    });
    const factory = createFactory(verifierClient, adminClient);

    new SupabaseAuthProvider(
      {
        ...config,
        secretKey: 'test-server-only-secret-key',
      },
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    expect(factory).toHaveBeenCalledTimes(2);
    expect(factory.mock.calls[1]?.[0]).toBe(config.url);
    expect(factory.mock.calls[1]?.[1]).toBe('test-server-only-secret-key');
    expect(factory.mock.calls[1]?.[2]).toEqual({
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  });

  it('returns only provider identity data from verified claims', async () => {
    const verifierClient = createVerifierClient({
      data: {
        claims: {
          sub: authUserId,
          email: 'tourist@example.com',
          role: 'SOC_SUPERVISOR',
          exp: 2_100_000_000,
          amr: [
            {
              method: 'password',
              timestamp: 2_000_000_000,
            },
          ],
        },
        header: {},
        signature: new Uint8Array(),
      },
      error: null,
    });
    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(
      provider.verifyAccessToken('verified-access-token'),
    ).resolves.toEqual({
      authUserId,
      email: 'tourist@example.com',
      authenticationMethods: [
        {
          method: 'password',
          timestamp: 2_000_000_000,
        },
      ],
      expiresAtEpochSeconds: 2_100_000_000,
    });
  });

  it('normalizes string AMR entries without inventing authentication timestamps', async () => {
    const verifierClient = createVerifierClient({
      data: {
        claims: {
          sub: authUserId,
          email: 'tourist@example.com',
          amr: ['password'],
        },
        header: {},
        signature: new Uint8Array(),
      },
      error: null,
    });

    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(
      provider.verifyAccessToken('verified-access-token'),
    ).resolves.toEqual({
      authUserId,
      email: 'tourist@example.com',
      authenticationMethods: [
        {
          method: 'password',
          timestamp: null,
        },
      ],
    });
  });

  it('returns a null email when no email claim is present', async () => {
    const verifierClient = createVerifierClient({
      data: {
        claims: {
          sub: authUserId,
        },
        header: {},
        signature: new Uint8Array(),
      },
      error: null,
    });
    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(
      provider.verifyAccessToken('verified-access-token'),
    ).resolves.toEqual({
      authUserId,
      email: null,
      authenticationMethods: [],
    });
  });

  it('fails closed when Supabase returns a verification error', async () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: new Error('verification failed'),
    });
    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(
      provider.verifyAccessToken('invalid-access-token'),
    ).rejects.toMatchObject({
      code: AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED,
    });
  });

  it('fails closed when Supabase returns neither claims nor an error', async () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });
    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(
      provider.verifyAccessToken('invalid-access-token'),
    ).rejects.toMatchObject({
      code: AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED,
    });
  });

  it('rejects verified claims without a valid UUID subject', async () => {
    const verifierClient = createVerifierClient({
      data: {
        claims: {
          sub: 'not-a-uuid',
          email: 'tourist@example.com',
        },
        header: {},
        signature: new Uint8Array(),
      },
      error: null,
    });
    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(
      provider.verifyAccessToken('verified-access-token'),
    ).rejects.toMatchObject({
      code: AuthProviderErrorCode.INVALID_IDENTITY,
    });
  });

  it('requires server-only admin configuration before deleting an auth user', async () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });
    const factory = createFactory(verifierClient);

    const provider = new SupabaseAuthProvider(
      config,
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(provider.deleteAuthUser(authUserId)).rejects.toBeInstanceOf(
      AuthProviderError,
    );

    await expect(provider.deleteAuthUser(authUserId)).rejects.toMatchObject({
      code: AuthProviderErrorCode.ADMIN_NOT_CONFIGURED,
    });
  });

  it('deletes a Supabase auth user through the isolated admin client', async () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });
    const adminClient = createAdminClient({
      data: { user: null },
      error: null,
    });
    const factory = createFactory(verifierClient, adminClient);

    const provider = new SupabaseAuthProvider(
      {
        ...config,
        secretKey: 'test-server-only-secret-key',
      },
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(provider.deleteAuthUser(authUserId)).resolves.toBeUndefined();

    expect(adminClient.auth.admin.deleteUser).toHaveBeenCalledWith(authUserId);
  });

  it('treats an already-absent Supabase auth user as successful deletion', async () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });

    const adminClient = createAdminClient({
      data: { user: null },
      error: {
        name: 'AuthApiError',
        message: 'User not found',
        status: 404,
        code: 'user_not_found',
      },
    });

    const factory = createFactory(verifierClient, adminClient);

    const provider = new SupabaseAuthProvider(
      {
        ...config,
        secretKey: 'test-server-only-secret-key',
      },
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(provider.deleteAuthUser(authUserId)).resolves.toBeUndefined();

    expect(adminClient.auth.admin.deleteUser).toHaveBeenCalledWith(authUserId);
  });

  it('maps Supabase admin deletion failures to a provider error', async () => {
    const verifierClient = createVerifierClient({
      data: null,
      error: null,
    });
    const adminClient = createAdminClient({
      data: { user: null },
      error: new Error('admin operation failed'),
    });
    const factory = createFactory(verifierClient, adminClient);

    const provider = new SupabaseAuthProvider(
      {
        ...config,
        secretKey: 'test-server-only-secret-key',
      },
      factory as unknown as typeof import('@supabase/supabase-js').createClient,
    );

    await expect(provider.deleteAuthUser(authUserId)).rejects.toMatchObject({
      code: AuthProviderErrorCode.ADMIN_OPERATION_FAILED,
    });
  });
});
