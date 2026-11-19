import { Controller, MessageEvent, Sse, UseGuards } from '@nestjs/common';
import type { Room } from '@prisma/client';
import { Observable } from 'rxjs';
import { Public } from '../auth/decorators';
import { CurrentRoom } from '../qr-access/current-room.decorator';
import { QrTokenGuard } from '../qr-access/qr-token.guard';
import { RealtimeService } from './realtime.service';

/**
 * Guest status stream of RealtimeModule (components.md 2 and 3; method names
 * from docs/design/class/backend-services.puml).
 *
 * Guests have no login; QrTokenGuard checks the room token before the stream
 * opens, so an invalid or inactive room gets HTTP 401 and no stream (US-RT-05
 * 5.2). The room comes only from the token (D-QR-1).
 */
@Public()
@UseGuards(QrTokenGuard)
@Controller('g/:qrToken')
export class GuestStreamController {
  constructor(private readonly realtime: RealtimeService) {}

  /** Server-Sent Events: `request.updated { id, status }` for the requests of this room (US-RT-04). */
  @Sse('stream')
  stream(@CurrentRoom() room: Room): Observable<MessageEvent> {
    return this.realtime.roomStream(room.id);
  }
}
