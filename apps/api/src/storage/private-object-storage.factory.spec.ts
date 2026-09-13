import { ConfigService } from '@nestjs/config';
import {
  PrivateObjectStorageError,
  PrivateObjectStorageErrorCode,
} from './private-object-storage';
import {
  createPrivateObjectStorage,
} from './private-object-storage.factory';
import {
  SupabasePrivateObjectStorage,
} from './supabase-private-object-storage.provider';
import {
  UnconfiguredPrivateObjectStorage,
} from './unconfigured-private-object-storage';

describe('createPrivateObjectStorage', () => {
  it('returns an unconfigured provider when no media bucket is configured', async () => {
    const storage = createPrivateObjectStorage(
      new ConfigService({}),
    );

    expect(storage).toBeInstanceOf(
      UnconfiguredPrivateObjectStorage,
    );

    await expect(
      storage.createSignedReadUrl(
        'incident/test.webm',
        120,
      ),
    ).rejects.toMatchObject({
      code:
        PrivateObjectStorageErrorCode.NOT_CONFIGURED,
    } satisfies Partial<PrivateObjectStorageError>);
  });

  it('creates the Supabase provider when private media storage is configured', () => {
    const storage = createPrivateObjectStorage(
      new ConfigService({
        SUPABASE_URL:
          'https://example-project.supabase.co',
        SUPABASE_SECRET_KEY:
          'test-server-only-secret-key',
        INCIDENT_MEDIA_STORAGE_BUCKET:
          'incident-voice',
      }),
    );

    expect(storage).toBeInstanceOf(
      SupabasePrivateObjectStorage,
    );
  });

  it('rejects an incomplete configured storage provider', () => {
    expect(() =>
      createPrivateObjectStorage(
        new ConfigService({
          INCIDENT_MEDIA_STORAGE_BUCKET:
            'incident-voice',
        }),
      ),
    ).toThrow();
  });
});
