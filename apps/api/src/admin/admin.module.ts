import { Module } from '@nestjs/common';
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
  controllers: [RoomsController, StaffAccountsController, CategoriesController, QrCodesController],
  providers: [RoomsService, StaffAccountsService, CategoriesService, QrCodesService],
  exports: [RoomsService, StaffAccountsService, CategoriesService, QrCodesService],
})
export class AdminModule {}
