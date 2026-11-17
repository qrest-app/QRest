import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { requireString } from '../common/validation';
import type { AuthUser } from './auth-user';
import { AuthService, TokenPair } from './auth.service';
import { CurrentUser, Public } from './decorators';

/**
 * Routes of AuthModule (components.md section 2). All three answer 200, not
 * Nest's default 201 for POST: they create nothing the client could address.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() body: unknown): Promise<TokenPair> {
    return this.auth.login(requireString(body, 'username'), requireString(body, 'password'));
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() body: unknown): Promise<{ accessToken: string }> {
    return this.auth.refresh(requireString(body, 'refreshToken'));
  }

  /** Needs a valid access token (components.md 5.3), so no @Public(). */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<void> {
    return this.auth.logout(user.sub, requireString(body, 'refreshToken'));
  }
}
