import type {
  ConfigService,
} from '@nestjs/config';
import {
  PrivateObjectStorage,
} from './private-object-storage';
import {
  SupabasePrivateObjectStorage,
} from './supabase-private-object-storage.provider';
import {
  UnconfiguredPrivateObjectStorage,
} from './unconfigured-private-object-storage';

export function createPrivateObjectStorage(
  configService: ConfigService,
): PrivateObjectStorage {
  const bucket = configService.get<string>(
    'INCIDENT_MEDIA_STORAGE_BUCKET',
  );

  if (!bucket) {
    return new UnconfiguredPrivateObjectStorage();
  }

  return new SupabasePrivateObjectStorage({
    url: configService.getOrThrow<string>(
      'SUPABASE_URL',
    ),
    secretKey: configService.getOrThrow<string>(
      'SUPABASE_SECRET_KEY',
    ),
    bucket,
  });
}
