/**
 * The room number as the API returns it in JSON.
 *
 * Room.roomNumber is text in the database (entities.puml), but every test sends
 * and reads it as a number (`room: 101`, `{ number: 101 }`). Open question to
 * Güney (PR notes, question 8). Until it is answered, room numbers are digits only
 * (the admin route will check this), so the conversion loses nothing. If the
 * answer is "text", only this function changes.
 */
export function roomNumberJson(roomNumber: string): number {
  return Number(roomNumber);
}
