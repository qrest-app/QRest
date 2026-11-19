import { Global, Module } from '@nestjs/common';
import { PrismaService, sharedPrismaService } from './prisma.service';

/** Global, so every service can inject PrismaService without importing the module. */
@Global()
@Module({
  // One shared pool instead of one per application, see sharedPrismaService.
  providers: [{ provide: PrismaService, useFactory: sharedPrismaService }],
  exports: [PrismaService],
})
export class PrismaModule {}
