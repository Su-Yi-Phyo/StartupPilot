import { Injectable } from '@nestjs/common';
import { AiProvider } from '../ai/ai-provider';
import { CreateProjectDto } from '../projects/project.dto';
import { EVALUATION_SCHEMA, validateEvaluation } from './evaluation.schema';
import { EVALUATION_INSTRUCTION } from './evaluation.prompt';
@Injectable()
export class EvaluationClient {
  constructor(private readonly ai: AiProvider) {}
  ensureConfigured() { this.ai.ensureConfigured(); }
  evaluate(brief: CreateProjectDto) {
    return this.ai.generate({ input: brief, instruction: EVALUATION_INSTRUCTION, schema: EVALUATION_SCHEMA,
      tool: 'submit_evaluation', validate: validateEvaluation });
  }
}
