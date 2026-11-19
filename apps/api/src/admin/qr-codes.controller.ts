import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '@qrest/shared';
import { Roles } from '../auth/decorators';
import { QrCodesService } from './qr-codes.service';

/**
 * QR code routes of AdminModule (components.md, section 2). Admins only
 * (US-QR-03 3.2, US-ADMIN-05). `no-store`: a QR code is a key to a room's guest
 * interface and is not kept by any cache.
 */
@Roles(UserRole.ADMIN)
@Controller('admin/rooms')
export class QrCodesController {
  constructor(private readonly qrCodes: QrCodesService) {}

  /** Declared before `:number/...`, so "qr.pdf" is never read as a room number. */
  @Post('qr.pdf')
  @HttpCode(HttpStatus.OK)
  async pdf(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(await this.qrCodes.pdf(body), {
      type: 'application/pdf',
      disposition: 'attachment; filename="qrest-room-qr-codes.pdf"',
    });
  }

  /** `{ roomNumber, qrToken, link }` (US-QR-03 3.1, US-ADMIN-04 4.3). */
  @Post(':number/qr')
  @HttpCode(HttpStatus.OK)
  async token(@Param('number') roomNumber: string, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return this.qrCodes.guestLink(roomNumber);
  }

  @Get(':number/qr.png')
  async png(@Param('number') roomNumber: string, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(await this.qrCodes.png(roomNumber), {
      type: 'image/png',
      disposition: `inline; filename="room-${encodeURIComponent(roomNumber)}.png"`,
    });
  }
}
