import { HttpStatus, Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { ApiErrorCode, FieldErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { FieldErrors } from '../common/validation';
import { publicGuestBaseUrl } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { QrTokenService } from '../qr-access/qr-token.service';
import { parseRoomNumber, roomNotFound } from './rooms.service';

/** At most this many rooms in one PDF, so one call cannot keep the server busy for long. */
const MAX_ROOMS_PER_PDF = 500;
/** Pixels of the PNG; large enough to print sharply at about 8 cm. */
const PNG_WIDTH = 600;
/** Error correction M: about 15 % of the code may be dirty or damaged and it still scans. */
const ERROR_CORRECTION = 'M';
/** Quiet zone around the code, in modules, the same in the PNG and in the PDF. */
const QUIET_ZONE = 2;
/** Side of the code on a PDF page, quiet zone included, in PDF points (about 12 cm). */
const PDF_QR_SIZE = 340;

/**
 * QR codes of rooms (US-QR-03, US-ADMIN-04). The code holds the guest link
 * `<PUBLIC_GUEST_BASE_URL>/g/<qrToken>` (D-ADMIN-4): the address comes from the
 * environment only, never from a request header.
 *
 * Only active rooms get a code: a code for a deactivated room would be refused by
 * QrTokenGuard anyway, and printing it would only produce a broken code.
 */
@Injectable()
export class QrCodesService {
  constructor(
    private readonly tokens: QrTokenService,
    private readonly prisma: PrismaService,
  ) {}

  /** The token and the link of an active room (POST /admin/rooms/:number/qr). */
  async guestLink(roomNumber: string): Promise<{ roomNumber: string; qrToken: string; link: string }> {
    await this.activeRoom(roomNumber);
    const qrToken = this.tokens.sign(roomNumber);
    return { roomNumber, qrToken, link: `${publicGuestBaseUrl()}/g/${qrToken}` };
  }

  /** The QR code of one room as PNG (US-ADMIN-04 4.1). */
  async png(roomNumber: string): Promise<Buffer> {
    const { link } = await this.guestLink(roomNumber);
    return this.qrPng(link);
  }

  /**
   * One A4 page per room, each with the room number as text and its QR code
   * (US-ADMIN-04 4.2). Body `{ roomNumbers: ["101", "102"] }` (backend-services.puml).
   * Unknown or inactive rooms: 400 with `unknownRooms`, and no PDF, so nobody
   * prints an incomplete set without noticing.
   */
  async pdf(body: unknown): Promise<Buffer> {
    const roomNumbers = this.parseRoomNumbers(body);
    const active = await this.prisma.room.findMany({
      where: { roomNumber: { in: roomNumbers }, isActive: true },
      select: { roomNumber: true },
    });
    const known = new Set(active.map((r) => r.roomNumber));
    const unknownRooms = roomNumbers.filter((n) => !known.has(n));
    if (unknownRooms.length > 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, 'Some rooms do not exist or are not active', {
        errors: { roomNumbers: FieldErrorCode.UNKNOWN_ROOM },
        unknownRooms,
      });
    }

    const base = publicGuestBaseUrl();
    const pages = roomNumbers.map((roomNumber) => ({
      roomNumber,
      link: `${base}/g/${this.tokens.sign(roomNumber)}`,
    }));

    const doc = new PDFDocument({ size: 'A4', autoFirstPage: false, info: { Title: 'QRest room QR codes' } });
    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });
    for (const page of pages) {
      doc.addPage();
      const width = doc.page.width;
      // The room number as real text (not part of the image), so it can be read and searched.
      doc.font('Helvetica-Bold').fontSize(64).text(page.roomNumber, 0, 120, { width, align: 'center' });
      this.drawQr(doc, page.link, (width - PDF_QR_SIZE) / 2, 240);
    }
    doc.end();
    return done;
  }

  private qrPng(link: string): Promise<Buffer> {
    return QRCode.toBuffer(link, {
      type: 'png',
      errorCorrectionLevel: ERROR_CORRECTION,
      margin: QUIET_ZONE,
      width: PNG_WIDTH,
    });
  }

  /**
   * Draws the QR code of `link` on the PDF page as vector squares, with its top-left
   * corner at (x, y) and the quiet zone included in PDF_QR_SIZE.
   *
   * Why not a PNG, as for the single-room route: turning the code into pixels was
   * almost all of the PDF's time (about 15 ms per room in Node, but about 900 ms per
   * room under Jest, growing with the pixel count), and a picture enlarged to 12 cm
   * prints less sharply than squares. The module matrix is the same one the PNG
   * renderer paints (same library, same error correction), so the code is identical.
   */
  private drawQr(doc: PDFKit.PDFDocument, link: string, x: number, y: number): void {
    const { modules } = QRCode.create(link, { errorCorrectionLevel: ERROR_CORRECTION });
    const cell = PDF_QR_SIZE / (modules.size + 2 * QUIET_ZONE);
    const left = x + QUIET_ZONE * cell;
    const top = y + QUIET_ZONE * cell;
    // One rectangle per run of dark modules in a row, filled once at the end: far
    // fewer drawing operations than one square per module.
    for (let row = 0; row < modules.size; row++) {
      let col = 0;
      while (col < modules.size) {
        if (!modules.get(row, col)) {
          col++;
          continue;
        }
        const start = col;
        while (col < modules.size && modules.get(row, col)) col++;
        doc.rect(left + start * cell, top + row * cell, (col - start) * cell, cell);
      }
    }
    doc.fillColor('black').fill();
  }

  private async activeRoom(roomNumber: string): Promise<void> {
    const room = await this.prisma.room.findUnique({ where: { roomNumber } });
    if (!room?.isActive) throw roomNotFound();
  }

  private parseRoomNumbers(body: unknown): string[] {
    const errors = new FieldErrors();
    const value = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).roomNumbers : undefined;
    if (!Array.isArray(value) || value.length === 0) {
      errors.add('roomNumbers', FieldErrorCode.REQUIRED);
    } else if (value.length > MAX_ROOMS_PER_PDF) {
      errors.add('roomNumbers', FieldErrorCode.TOO_LONG);
    } else {
      for (const item of value) parseRoomNumber(item, errors, 'roomNumbers');
    }
    errors.throwIfAny();
    return [...new Set(value as string[])];
  }
}
