import {
  createClient,
  type SupabaseClient,
} from '@supabase/supabase-js';
import {
  PrivateObjectStorage,
  PrivateObjectStorageError,
  PrivateObjectStorageErrorCode,
  type UploadPrivateObjectInput,
} from './private-object-storage';

export interface SupabasePrivateObjectStorageConfig {
  url: string;
  secretKey: string;
  bucket: string;
}

type SupabaseClientFactory = typeof createClient;

const serverAuthOptions = {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false,
} as const;

export class SupabasePrivateObjectStorage
  extends PrivateObjectStorage
{
  private readonly client: SupabaseClient;

  constructor(
    private readonly config:
      SupabasePrivateObjectStorageConfig,
    clientFactory: SupabaseClientFactory = createClient,
  ) {
    super();

    this.client = clientFactory(
      config.url,
      config.secretKey,
      {
        auth: serverAuthOptions,
      },
    );
  }

  async upload(
    input: UploadPrivateObjectInput,
  ): Promise<void> {
    try {
      const { error } =
        await this.client.storage
          .from(this.config.bucket)
          .upload(
            input.storageKey,
            input.bytes,
            {
              contentType:
                input.contentType,
              upsert: false,
            },
          );

      if (error) {
        throw new PrivateObjectStorageError(
          PrivateObjectStorageErrorCode.UPLOAD_FAILED,
          { cause: error },
        );
      }
    } catch (error) {
      if (
        error instanceof
        PrivateObjectStorageError
      ) {
        throw error;
      }

      throw new PrivateObjectStorageError(
        PrivateObjectStorageErrorCode.UPLOAD_FAILED,
        { cause: error },
      );
    }
  }

  async remove(
    storageKey: string,
  ): Promise<void> {
    try {
      const { error } =
        await this.client.storage
          .from(this.config.bucket)
          .remove([storageKey]);

      if (error) {
        throw new PrivateObjectStorageError(
          PrivateObjectStorageErrorCode.REMOVE_FAILED,
          { cause: error },
        );
      }
    } catch (error) {
      if (
        error instanceof
        PrivateObjectStorageError
      ) {
        throw error;
      }

      throw new PrivateObjectStorageError(
        PrivateObjectStorageErrorCode.REMOVE_FAILED,
        { cause: error },
      );
    }
  }

  async createSignedReadUrl(
    storageKey: string,
    expiresInSeconds: number,
  ): Promise<string> {
    try {
      const { data, error } =
        await this.client.storage
          .from(this.config.bucket)
          .createSignedUrl(
            storageKey,
            expiresInSeconds,
          );

      if (
        error ||
        !data ||
        typeof data.signedUrl !==
          'string' ||
        data.signedUrl.length === 0
      ) {
        throw new PrivateObjectStorageError(
          PrivateObjectStorageErrorCode.SIGNED_URL_FAILED,
          error
            ? { cause: error }
            : undefined,
        );
      }

      return data.signedUrl;
    } catch (error) {
      if (
        error instanceof
        PrivateObjectStorageError
      ) {
        throw error;
      }

      throw new PrivateObjectStorageError(
        PrivateObjectStorageErrorCode.SIGNED_URL_FAILED,
        { cause: error },
      );
    }
  }
}
