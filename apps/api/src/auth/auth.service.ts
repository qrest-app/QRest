import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID } from 'crypto';
import { ApiErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../prisma/prisma.service';
import { TokenType, toAccessClaims } from './auth-user';
import { PasswordService } from './password.service';

/** D-AUTH-1. */
const ACCESS_TOKEN_SECONDS = 15 * 60;
const REFRESH_TOKEN_SECONDS = 7 * 24 * 60 * 60;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * SHA-256, not Argon2id, for refresh tokens (components.md 5.3): the token is long
 * and random, so a fast hash cannot be brute-forced, and the row must be found by
 * its hash, which a salted hash would not allow.
 */
function sha256(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Hash of a random password nobody knows, made once per process with the same
 * parameters as every real hash. Log in verifies against it when the username does
 * not exist, so an unknown username costs the same time as a wrong password
 * (components.md 5.3, US-AUTH-01 1.2).
 */
let dummyHash: Promise<string> | undefined;

/** One message for all three causes, so the answer does not reveal which usernames exist. */
const invalidCredentials = () =>
  new ApiException(HttpStatus.UNAUTHORIZED, ApiErrorCode.INVALID_CREDENTIALS, 'Invalid username or password');

const invalidRefreshToken = () =>
  new ApiException(HttpStatus.UNAUTHORIZED, ApiErrorCode.REFRESH_TOKEN_INVALID, 'Invalid refresh token');

/** Log in, refresh, log out (US-AUTH-01 to 03; components.md 5.3). */
@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
  ) {}

  /** Builds the dummy hash at start-up, so not even the first unknown username is faster. */
  onModuleInit(): void {
    dummyHash ??= this.passwords.hash(randomUUID());
  }

  async login(username: string, password: string): Promise<TokenPair> {
    const user = await this.prisma.user.findUnique({ where: { username }, include: { department: true } });

    if (!user) {
      dummyHash ??= this.passwords.hash(randomUUID());
      await this.passwords.verify(await dummyHash, password);
      throw invalidCredentials();
    }
    // The password is checked before isActive, so a deactivated account costs the
    // same time and gets the same answer as a wrong password.
    const passwordOk = await this.passwords.verify(user.passwordHash, password);
    if (!passwordOk || !user.isActive) throw invalidCredentials();

    const now = Math.floor(Date.now() / 1000);
    const accessToken = await this.signAccessToken(user, now);

    // jti makes every refresh token unique, even two logins of one user in the same
    // second; without it both tokens would be equal and so would their hashes
    // (RefreshToken.tokenHash is unique).
    const exp = now + REFRESH_TOKEN_SECONDS;
    const refreshToken = await this.jwt.signAsync({
      sub: user.id,
      typ: TokenType.REFRESH,
      jti: randomUUID(),
      iat: now,
      exp,
    });
    // One clock: the row expires at the same second as the token itself.
    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(refreshToken), expiresAt: new Date(exp * 1000) },
    });

    return { accessToken, refreshToken };
  }

  /**
   * A new access token for a valid refresh token (US-AUTH-02 2.1). No rotation:
   * the refresh token stays the same (components.md 5.3).
   */
  async refresh(refreshToken: string): Promise<{ accessToken: string }> {
    let claims: Record<string, unknown>;
    try {
      claims = await this.jwt.verifyAsync<Record<string, unknown>>(refreshToken);
    } catch {
      throw invalidRefreshToken();
    }
    if (claims.typ !== TokenType.REFRESH) throw invalidRefreshToken();

    // The signature proves the API issued the token; only the row says whether it
    // was revoked (log out, deactivation).
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: { include: { department: true } } },
    });
    if (!row || row.revokedAt || row.expiresAt <= new Date() || !row.user.isActive) {
      throw invalidRefreshToken();
    }
    return { accessToken: await this.signAccessToken(row.user, Math.floor(Date.now() / 1000)) };
  }

  /**
   * Revokes one refresh token of the logged-in user (US-AUTH-03). An unknown or
   * already revoked token is not an error, so the client can always finish a log
   * out. `userId` in the filter stops a user from revoking someone else's token.
   */
  async logout(userId: string, refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revokes every refresh token of a user; used when an account is deactivated (US-ADMIN-02 2.4). */
  async revokeAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private signAccessToken(user: Parameters<typeof toAccessClaims>[0], now: number): Promise<string> {
    return this.jwt.signAsync({ ...toAccessClaims(user), iat: now, exp: now + ACCESS_TOKEN_SECONDS });
  }
}
