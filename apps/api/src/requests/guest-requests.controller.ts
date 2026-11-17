import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Room } from '@prisma/client';
import type { Response } from 'express';
import { Public } from '../auth/decorators';
import { bodyField } from '../common/validation';
import { CurrentRoom } from '../qr-access/current-room.decorator';
import { QrTokenGuard } from '../qr-access/qr-token.guard';
import { StorageService } from '../storage/storage.service';
import { MAX_PHOTO_BYTES, UploadedPhoto } from './guest-form';
import { guestRequestJson } from './request-json';
import { RequestLifecycleService } from './request-lifecycle.service';
import { RequestsService } from './requests.service';

/**
 * Hard limit while a multipart upload is read into memory. Above it multer stops
 * reading and the answer is 413, so nobody can fill the memory with one upload.
 * It is twice the real limit on purpose: a photo between 5 and 10 MB still
 * reaches the form check and gets the normal 400 with the fields sent back
 * (US-FORM-03 3.3).
 */
const UPLOAD_HARD_LIMIT_BYTES = 2 * MAX_PHOTO_BYTES;

/** Guest routes of RequestsModule (components.md, section 2). Method names follow backend-services.puml. */
// Guests have no login; QrTokenGuard checks the room token (components.md 2.2).
@Public()
@UseGuards(QrTokenGuard)
@Controller('g/:qrToken/requests')
export class GuestRequestsController {
  constructor(
    private readonly requests: RequestsService,
    private readonly lifecycle: RequestLifecycleService,
  ) {}

  /**
   * JSON, or multipart/form-data when a photo is attached (field `photo`).
   * 201 for a new request, 200 with the existing one for a repeated
   * clientRequestId (components.md 5.3).
   */
  @Post()
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: UPLOAD_HARD_LIMIT_BYTES, files: 1 } }))
  async create(
    @CurrentRoom() room: Room,
    @Param('qrToken') qrToken: string,
    @Body() form: unknown,
    @UploadedFile() photo: UploadedPhoto | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const clientRequestId =
      typeof form === 'object' && form !== null ? (form as Record<string, unknown>).clientRequestId : undefined;
    const { request, created } = await this.requests.create(room, form, photo, clientRequestId);
    res.status(created ? 201 : 200);
    return guestRequestJson(request, qrToken);
  }

  @Get()
  async list(@CurrentRoom() room: Room, @Param('qrToken') qrToken: string) {
    const requests = await this.requests.listForRoom(room);
    return { requests: requests.map((r) => guestRequestJson(r, qrToken)) };
  }

  @Get(':id')
  async read(@CurrentRoom() room: Room, @Param('qrToken') qrToken: string, @Param('id') id: string) {
    return guestRequestJson(await this.requests.readForRoom(room, id), qrToken);
  }

  /** CREATED or ASSIGNED of the own room; IN_PROGRESS is for a manager only (D-2, 403). */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancel(@CurrentRoom() room: Room, @Param('qrToken') qrToken: string, @Param('id') id: string) {
    return guestRequestJson(await this.lifecycle.cancelByGuest(room, id), qrToken);
  }

  /** Body `{ score, comment }` (backend-services.puml, Rating); within 24 hours after DONE (D-6). */
  @Post(':id/rate')
  @HttpCode(HttpStatus.OK)
  async rate(@CurrentRoom() room: Room, @Param('qrToken') qrToken: string, @Param('id') id: string, @Body() body: unknown) {
    const request = await this.lifecycle.rate(room, id, bodyField(body, 'score'), bodyField(body, 'comment'));
    return guestRequestJson(request, qrToken);
  }

  /**
   * The photo, streamed through the API under the same rule as the request
   * itself (D-FORM-2): own room, 24-hour window.
   */
  @Get(':id/photo')
  async photo(@CurrentRoom() room: Room, @Param('id') id: string, @Res({ passthrough: true }) res: Response) {
    const request = await this.requests.readForRoom(room, id);
    const stream = await this.requests.openPhoto(request);
    // private, no-store: no shared cache keeps a photo of a guest room;
    // nosniff: the browser uses the stored type and never guesses another one.
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(stream, { type: StorageService.contentTypeOf(request.imageObjectKey!) });
  }
}
