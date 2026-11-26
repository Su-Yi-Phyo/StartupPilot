import { PlanningEvidenceModule } from '../idea-validation/planning-evidence.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { BusinessModelCanvas } from './canvas.entity';
import { CanvasController } from './canvas.controller';
import { CanvasService } from './canvas.service';
import { AiModule } from '../ai/ai.module';
import { CanvasGenerationClient } from './canvas-generation.client';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { CanvasAiService } from './canvas-ai.service';
import { FinancialScenario } from './financial.entity';
import { FinancialService } from './financial.service';
import { FinancialController } from './financial.controller';
@Module({ imports: [PlanningEvidenceModule, AuthModule, ProjectsModule, AiModule, TypeOrmModule.forFeature([BusinessModelCanvas, ProjectValidation, FinancialScenario])], controllers: [CanvasController, FinancialController], providers: [CanvasService, CanvasAiService, CanvasGenerationClient, FinancialService] })
export class CanvasModule {}
