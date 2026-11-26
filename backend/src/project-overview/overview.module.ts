import { Module, Controller, Get, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectsModule } from '../projects/projects.module';
import { AuthModule } from '../auth/auth.module';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { BusinessModelCanvas } from '../business-model/canvas.entity';
import { MvpFeature } from '../mvp/mvp.entity';
import { SavedMvpPlan } from '../mvp/mvp-plan.entity';
import { Milestone } from '../roadmap/milestone.entity';
import { SavedRoadmapPlan } from '../roadmap/roadmap-plan.entity';
import { OverviewService } from './overview.service';
import { FinancialScenario } from '../business-model/financial.entity';
@ApiTags('Projects') @ApiBearerAuth() @UseGuards(JwtGuard)
@Controller('projects/:id/overview')
class OverviewController {
  constructor(private readonly overview: OverviewService) {}
  @Get() @ApiOperation({ summary: 'Read saved project progress and recent activity', description: 'Metrics are computed from saved evaluations, canvas sections, features and milestones. Planning progress is distinct from implementation completion and business viability.' })
  get(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.overview.get(req.userId!, id); }
}
@Module({ imports: [AuthModule, ProjectsModule, TypeOrmModule.forFeature([ProjectValidation, BusinessModelCanvas, MvpFeature, SavedMvpPlan, Milestone, SavedRoadmapPlan, FinancialScenario])], controllers: [OverviewController], providers: [OverviewService] })
export class OverviewModule {}
