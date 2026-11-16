import { Controller, Get, Post } from '@nestjs/common';
import { notImplemented } from '../common/not-implemented';

/**
 * Routes of TriageModule (components.md, section 2). Method names follow
 * docs/design/class/backend-services.puml. Each body answers 501 until
 * WBS 5.7 builds it; the parameters are added together with the rule.
 */
@Controller('triage')
export class TriageController {
  @Post('suggest')
  suggest(): never {
    return notImplemented('5.7');
  }

  @Get('eval')
  eval(): never {
    return notImplemented('5.7');
  }
}
