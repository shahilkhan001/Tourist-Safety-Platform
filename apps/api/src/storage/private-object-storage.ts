export enum PrivateObjectStorageErrorCode {
  NOT_CONFIGURED = 'NOT_CONFIGURED',
  UPLOAD_FAILED = 'UPLOAD_FAILED',
  REMOVE_FAILED = 'REMOVE_FAILED',
  SIGNED_URL_FAILED = 'SIGNED_URL_FAILED',
}

export class PrivateObjectStorageError extends Error {
  constructor(
    public readonly code: PrivateObjectStorageErrorCode,
    options?: ErrorOptions,
  ) {
    super(
      code === PrivateObjectStorageErrorCode.NOT_CONFIGURED
        ? 'Private object storage is not configured.'
        : 'Private object storage operation failed.',
      options,
    );
    this.name = 'PrivateObjectStorageError';
  }
}

export interface UploadPrivateObjectInput {
  storageKey: string;
  contentType: string;
  bytes: Uint8Array;
}

export abstract class PrivateObjectStorage {
  abstract upload(
    input: UploadPrivateObjectInput,
  ): Promise<void>;

  abstract remove(
    storageKey: string,
  ): Promise<void>;

  abstract createSignedReadUrl(
    storageKey: string,
    expiresInSeconds: number,
  ): Promise<string>;
}
