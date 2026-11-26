import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { ApplyRoadmapDto, GenerateRoadmapDto } from './roadmap-plan.dto';
import { RoadmapPlanService } from './roadmap-plan.service';
@ApiTags('Roadmap') @ApiBearerAuth() @UseGuards(JwtGuard)
@Controller('projects/:id/roadmap-plan')
export class RoadmapPlanController {
  constructor(private readonly service: RoadmapPlanService) {}
  @Get() get(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.service.get(req.userId!, id); }
  @Post('suggestions') @ApiOperation({ summary: 'Draft a roadmap from unassigned saved MVP features', description: 'Acknowledged external processing of the saved brief, MVP plan, features, existing milestones, and optional planning constraints. Uses AI credit. 45-second timeout, at most one schema retry, process-local 60-second cooldown. Suggestions are not saved until reviewed and applied.' })
  generate(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: GenerateRoadmapDto) { return this.service.generate(req.userId!, id, body); }
  @Post('apply') @ApiOperation({ summary: 'Atomically save reviewed roadmap notes and add selected milestones', description: 'Current plan version required. Existing milestones and feature statuses remain unchanged. Rejects missing, cross-project, or already-assigned selected features.' })
  apply(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: ApplyRoadmapDto) { return this.service.apply(req.userId!, id, body); }
}
