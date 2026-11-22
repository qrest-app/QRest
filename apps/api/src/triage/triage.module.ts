import { Module } from '@nestjs/common';
import { TriageController } from './triage.controller';
import { TriageService } from './triage.service';
import { LlmClient } from './llm.client';

/** TriageModule: see docs/design/arch/components.md, section 2. */
@Module({
  controllers: [TriageController],
  providers: [TriageService, LlmClient],
  exports: [TriageService, LlmClient],
})
export class TriageModule {}
