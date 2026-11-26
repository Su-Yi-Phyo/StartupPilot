import { AssumptionValidation } from './assumption-validation.entity';
import { AssumptionValidationService } from './assumption-validation.service';
import { AssumptionValidationController } from './assumption-validation.controller';
import { AiModule } from '../ai/ai.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { EvaluationClient } from './evaluation.client';
import { IdeaValidationController } from './idea-validation.controller';
import { IdeaValidationService } from './idea-validation.service';
import { ProjectValidation } from './project-validation.entity';

@Module({ imports: [AiModule, ConfigModule, AuthModule, ProjectsModule, TypeOrmModule.forFeature([ProjectValidation, AssumptionValidation])],
  controllers: [IdeaValidationController, AssumptionValidationController], providers: [IdeaValidationService, EvaluationClient, AssumptionValidationService] })
export class IdeaValidationModule {}
