import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { qrSecret } from '../config';

/**
 * Signs and checks room QR tokens (US-QR-01, US-QR-04; components.md section 2).
 *
 * Format: `<payload>.<signature>`, both base64url.
 *   payload   = the room number as text
 *   signature = HMAC-SHA256(QR_SECRET, payload)
 * The same format as makeValidToken in tests/support/helpers.js.
 *
 * Why an HMAC and not a random token per room stored in the database: the token
 * proves itself, so a guest request needs no lookup to know the token is genuine,
 * and changing the room number in the payload breaks the signature (US-QR-01 1.2).
 * Only QR_SECRET can make a valid token, and it never leaves the API (US-QR-04).
 *
 * The token does not expire (charter, Out-of-Scope). A removed room is refused by
 * QrTokenGuard, which also checks Room.isActive (US-QR-01 1.4).
 */
@Injectable()
export class QrTokenService {
  private readonly key = qrSecret();

  sign(roomNumber: string | number): string {
    const payload = Buffer.from(String(roomNumber)).toString('base64url');
    return `${payload}.${this.signature(payload)}`;
  }

  /** The room number, or null for a malformed or wrongly signed token. Never throws. */
  verify(qrToken: string): string | null {
    const parts = qrToken.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
    const [payload, signature] = parts;

    // Constant-time comparison: `===` stops at the first different character, so
    // the answer time would tell an attacker how much of a guessed signature is
    // right. timingSafeEqual needs equal lengths, which is checked first; the
    // length of a valid signature is no secret.
    const expected = Buffer.from(this.signature(payload));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

    const roomNumber = Buffer.from(payload, 'base64url').toString('utf8');
    return roomNumber.length > 0 ? roomNumber : null;
  }

  private signature(payload: string): string {
    return createHmac('sha256', this.key).update(payload).digest('base64url');
  }
}
