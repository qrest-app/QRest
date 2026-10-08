'use strict';

/**
 * QR token helpers — STUB. See backend-qr-access.md (US-QR-01..04).
 *
 * NOT IMPLEMENTED. The real version signs a room id with an HMAC using a
 * server-only secret and verifies it. Tests assert that a tampered room id or a
 * token signed with a different key is rejected, and that the secret never
 * leaves the server. Against these stubs those assertions FAIL by design.
 */

/**
 * Create a signed QR token for a room.
 * @param {string|number} roomNumber
 * @returns {string} opaque token embedded in the /g/:qrToken link
 */
function sign(roomNumber) {
  return undefined; // STUB
}

/**
 * Verify a token and return the room it identifies, or null when invalid.
 * @param {string} token
 * @returns {string|null} room number, or null on bad signature / malformed input
 */
function verify(token) {
  return undefined; // STUB
}

module.exports = { sign, verify };
