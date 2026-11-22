import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Password hashing with Argon2id (US-AUTH-05, components.md section 2).
 *
 * The parameters are the argon2 package defaults (64 MiB memory, 3 passes,
 * parallelism 4), the same the seed uses, and above the OWASP minimum for
 * Argon2id. They are stored inside each hash, so they can be raised later
 * without breaking existing hashes.
 */
@Injectable()
export class PasswordService {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  /** False for a wrong password and for a malformed hash; never throws. */
  async verify(passwordHash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash, plain);
    } catch {
      return false;
    }
  }
}
