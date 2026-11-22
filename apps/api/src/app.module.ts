import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { QrAccessModule } from './qr-access/qr-access.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RequestsModule } from './requests/requests.module';
import { StorageModule } from './storage/storage.module';
import { TriageModule } from './triage/triage.module';

/**
 * Root module (components.md, section 2): imports every module.
 *
 * Global guards, in this order (Nest runs APP_GUARD providers in the order they
 * are listed): JwtAuthGuard first, so RolesGuard always finds the AuthUser.
 * ApiExceptionFilter gives every error response a code (D-I18N-3).
 * RequestLoggingMiddleware is not registered here but in http-app.ts, see the
 * comment there.
 */
@Module({
  imports: [
    PrismaModule,
    HealthModule,
    AuthModule,
    QrAccessModule,
    RequestsModule,
    RealtimeModule,
    TriageModule,
    DashboardModule,
    AdminModule,
    StorageModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
