import {
  PrivateObjectStorage,
  PrivateObjectStorageError,
  PrivateObjectStorageErrorCode,
  type UploadPrivateObjectInput,
} from './private-object-storage';

export class UnconfiguredPrivateObjectStorage
  extends PrivateObjectStorage
{
  async upload(
    _input: UploadPrivateObjectInput,
  ): Promise<void> {
    throw this.notConfigured();
  }

  async remove(
    _storageKey: string,
  ): Promise<void> {
    throw this.notConfigured();
  }

  async createSignedReadUrl(
    _storageKey: string,
    _expiresInSeconds: number,
  ): Promise<string> {
    throw this.notConfigured();
  }

  private notConfigured(): PrivateObjectStorageError {
    return new PrivateObjectStorageError(
      PrivateObjectStorageErrorCode.NOT_CONFIGURED,
    );
  }
}
