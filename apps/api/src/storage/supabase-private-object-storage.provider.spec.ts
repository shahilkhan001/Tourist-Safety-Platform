import {
  createClient,
} from '@supabase/supabase-js';
import {
  PrivateObjectStorageErrorCode,
} from './private-object-storage';
import {
  SupabasePrivateObjectStorage,
} from './supabase-private-object-storage.provider';

describe('SupabasePrivateObjectStorage', () => {
  function createSubject() {
    const upload = jest.fn();
    const remove = jest.fn();
    const createSignedUrl = jest.fn();

    const from = jest.fn(() => ({
      upload,
      remove,
      createSignedUrl,
    }));

    const clientFactory = jest.fn(() => ({
      storage: {
        from,
      },
    })) as unknown as typeof createClient;

    const storage =
      new SupabasePrivateObjectStorage(
        {
          url:
            'https://example-project.supabase.co',
          secretKey:
            'test-server-only-secret-key',
          bucket: 'incident-voice',
        },
        clientFactory,
      );

    return {
      storage,
      upload,
      remove,
      createSignedUrl,
      from,
    };
  }

  it('uploads without upsert to the configured private bucket', async () => {
    const subject = createSubject();
    const bytes = new Uint8Array([1, 2, 3]);

    subject.upload.mockResolvedValue({
      data: {
        path: 'incident/key.webm',
      },
      error: null,
    });

    await subject.storage.upload({
      storageKey: 'incident/key.webm',
      contentType: 'audio/webm',
      bytes,
    });

    expect(subject.from).toHaveBeenCalledWith(
      'incident-voice',
    );
    expect(subject.upload).toHaveBeenCalledWith(
      'incident/key.webm',
      bytes,
      {
        contentType: 'audio/webm',
        upsert: false,
      },
    );
  });

  it('removes only the requested object key', async () => {
    const subject = createSubject();

    subject.remove.mockResolvedValue({
      data: [],
      error: null,
    });

    await subject.storage.remove(
      'incident/key.webm',
    );

    expect(subject.remove).toHaveBeenCalledWith([
      'incident/key.webm',
    ]);
  });

  it('creates a short-lived signed read URL', async () => {
    const subject = createSubject();

    subject.createSignedUrl.mockResolvedValue({
      data: {
        signedUrl:
          'https://example.test/private-signed-url',
      },
      error: null,
    });

    await expect(
      subject.storage.createSignedReadUrl(
        'incident/key.webm',
        120,
      ),
    ).resolves.toBe(
      'https://example.test/private-signed-url',
    );

    expect(
      subject.createSignedUrl,
    ).toHaveBeenCalledWith(
      'incident/key.webm',
      120,
    );
  });

  it('maps provider upload failures to a sanitized storage error', async () => {
    const subject = createSubject();

    subject.upload.mockResolvedValue({
      data: null,
      error: new Error(
        'provider-specific sensitive detail',
      ),
    });

    await expect(
      subject.storage.upload({
        storageKey: 'incident/key.webm',
        contentType: 'audio/webm',
        bytes: new Uint8Array([1]),
      }),
    ).rejects.toMatchObject({
      name: 'PrivateObjectStorageError',
      code:
        PrivateObjectStorageErrorCode.UPLOAD_FAILED,
      message:
        'Private object storage operation failed.',
    });
  });

  it('maps thrown provider exceptions to sanitized storage errors', async () => {
    const subject = createSubject();

    subject.upload.mockRejectedValueOnce(
      new Error(
        'provider-thrown upload detail',
      ),
    );

    await expect(
      subject.storage.upload({
        storageKey:
          'incident/key.webm',
        contentType:
          'audio/webm',
        bytes:
          new Uint8Array([1]),
      }),
    ).rejects.toMatchObject({
      code:
        PrivateObjectStorageErrorCode.UPLOAD_FAILED,
      message:
        'Private object storage operation failed.',
    });

    subject.remove.mockRejectedValueOnce(
      new Error(
        'provider-thrown remove detail',
      ),
    );

    await expect(
      subject.storage.remove(
        'incident/key.webm',
      ),
    ).rejects.toMatchObject({
      code:
        PrivateObjectStorageErrorCode.REMOVE_FAILED,
      message:
        'Private object storage operation failed.',
    });

    subject.createSignedUrl
      .mockRejectedValueOnce(
        new Error(
          'provider-thrown signed-url detail',
        ),
      );

    await expect(
      subject.storage.createSignedReadUrl(
        'incident/key.webm',
        120,
      ),
    ).rejects.toMatchObject({
      code:
        PrivateObjectStorageErrorCode.SIGNED_URL_FAILED,
      message:
        'Private object storage operation failed.',
    });
  });

  it('rejects an invalid signed-url provider response', async () => {
    const subject = createSubject();

    subject.createSignedUrl.mockResolvedValue({
      data: null,
      error: null,
    });

    await expect(
      subject.storage.createSignedReadUrl(
        'incident/key.webm',
        120,
      ),
    ).rejects.toMatchObject({
      code:
        PrivateObjectStorageErrorCode.SIGNED_URL_FAILED,
    });
  });
});
