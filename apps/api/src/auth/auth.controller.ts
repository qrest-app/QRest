import { Controller, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of AuthModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.3 builds it; the parameters are added together with the rule.
 */
@Controller('auth')
export class AuthController {
  @Post('login')
  login(): never {
    return notImplemented('5.3');
  }

  @Post('refresh')
  refresh(): never {
    return notImplemented('5.3');
  }

  @Post('logout')
  logout(): never {
    return notImplemented('5.3');
  }
}
