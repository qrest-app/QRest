import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { QrAccessModule } from '../qr-access/qr-access.module';
import { RoomsController } from './rooms.controller';
import { StaffAccountsController } from './staff-accounts.controller';
import { CategoriesController } from './categories.controller';
import { QrCodesController } from './qr-codes.controller';
import { RoomsService } from './rooms.service';
import { StaffAccountsService } from './staff-accounts.service';
import { CategoriesService } from './categories.service';
import { QrCodesService } from './qr-codes.service';

/** AdminModule: see docs/design/arch/components.md, section 2. */
@Module({
  // AuthService and PasswordService for StaffAccountsService; QrTokenService for QrCodesService.
  imports: [AuthModule, QrAccessModule],
  controllers: [RoomsController, StaffAccountsController, CategoriesController, QrCodesController],
  providers: [RoomsService, StaffAccountsService, CategoriesService, QrCodesService],
  exports: [RoomsService, StaffAccountsService, CategoriesService, QrCodesService],
})
export class AdminModule {}
