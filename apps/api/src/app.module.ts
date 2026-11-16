import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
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
 * Still to come with WBS 5.3: JwtAuthGuard and RolesGuard as global guards
 * (APP_GUARD). RequestLoggingMiddleware is not registered here but in
 * http-app.ts, see the comment there.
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
})
export class AppModule {}
