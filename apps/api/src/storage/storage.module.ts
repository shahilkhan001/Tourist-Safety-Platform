import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createPrivateObjectStorage,
} from './private-object-storage.factory';
import {
  PrivateObjectStorage,
} from './private-object-storage';

@Module({
  providers: [
    {
      provide: PrivateObjectStorage,
      inject: [ConfigService],
      useFactory: createPrivateObjectStorage,
    },
  ],
  exports: [PrivateObjectStorage],
})
export class StorageModule {}
