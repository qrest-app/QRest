import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/** True for a unique-constraint violation (Prisma P2002), for example two creates of one room number at once. */
export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

/**
 * Runs `work` in a SERIALIZABLE transaction and retries it when PostgreSQL aborts
 * it for a conflict (Prisma P2034).
 *
 * For rules of the form "read some rows, decide, then write", for example "the
 * last active admin may not be deactivated" (US-ADMIN-02 2.7) or "an account
 * with open requests may not be deactivated" (D-ADMIN-2). Under the default
 * READ COMMITTED level two such transactions can both read "2 admins", both
 * deactivate one, and leave none. SERIALIZABLE makes PostgreSQL notice that the
 * rows one transaction read were changed by the other and abort one of them; the
 * retry then reads the new state and decides again.
 */
export async function serializable<T>(
  prisma: PrismaService,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
  attempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (err) {
      const conflict = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034';
      if (!conflict || attempt >= attempts) throw err;
    }
  }
}
