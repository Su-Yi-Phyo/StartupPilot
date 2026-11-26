import { PlanningEvidenceModule } from '../idea-validation/planning-evidence.service';
import { FinancialScenario } from '../business-model/financial.entity';
import { AiModule } from '../ai/ai.module';
import { BusinessModelCanvas } from '../business-model/canvas.entity';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { SavedMvpPlan } from './mvp-plan.entity';
import { MvpPlanClient } from './mvp-plan.client';
import { MvpPlanService } from './mvp-plan.service';
import { MvpPlanController } from './mvp-plan.controller';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { MvpFeature } from './mvp.entity';
import { MvpController } from './mvp.controller';
import { MvpService } from './mvp.service';
@Module({ imports: [PlanningEvidenceModule, AiModule, AuthModule, ProjectsModule, TypeOrmModule.forFeature([MvpFeature, SavedMvpPlan, BusinessModelCanvas, ProjectValidation, FinancialScenario])], controllers: [MvpController, MvpPlanController], providers: [MvpService, MvpPlanService, MvpPlanClient] })
export class MvpModule {}
