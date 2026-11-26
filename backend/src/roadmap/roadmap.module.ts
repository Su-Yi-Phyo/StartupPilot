import { PlanningEvidenceModule } from '../idea-validation/planning-evidence.service';
import { AiModule } from '../ai/ai.module';
import { SavedMvpPlan } from '../mvp/mvp-plan.entity';
import { MvpFeature } from '../mvp/mvp.entity';
import { SavedRoadmapPlan } from './roadmap-plan.entity';
import { RoadmapPlanClient } from './roadmap-plan.client';
import { RoadmapPlanService } from './roadmap-plan.service';
import { RoadmapPlanController } from './roadmap-plan.controller';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { Milestone } from './milestone.entity';
import { RoadmapController } from './roadmap.controller';
import { RoadmapService } from './roadmap.service';
@Module({ imports: [PlanningEvidenceModule, AiModule, AuthModule, ProjectsModule, TypeOrmModule.forFeature([Milestone, SavedRoadmapPlan, SavedMvpPlan, MvpFeature])], controllers: [RoadmapController, RoadmapPlanController], providers: [RoadmapService, RoadmapPlanService, RoadmapPlanClient] })
export class RoadmapModule {}
