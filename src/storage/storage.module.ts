import { Module } from '@nestjs/common';
import { LocalFileStorage } from './file-storage';

@Module({
  providers: [{ provide: 'FILE_STORAGE', useClass: LocalFileStorage }, LocalFileStorage],
  exports: ['FILE_STORAGE', LocalFileStorage],
})
export class StorageModule {}
