import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Global, so every service can inject PrismaService without importing the module. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
