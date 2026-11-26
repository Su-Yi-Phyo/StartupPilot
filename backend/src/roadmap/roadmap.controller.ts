import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { ListFeaturesDto } from '../mvp/mvp.dto';
import { CreateMilestoneDto, MilestoneDto, MilestoneListDto, UpdateMilestoneDto } from './roadmap.dto';
import { RoadmapService } from './roadmap.service';
@ApiTags('Roadmap') @ApiBearerAuth() @UseGuards(JwtGuard)
@ApiUnauthorizedResponse({ description: 'Invalid or expired token.' }) @ApiNotFoundResponse({ description: 'Project or milestone not found or inaccessible.' }) @ApiBadRequestResponse({ description: 'Invalid fields, date, feature assignments, UUID, or pagination.' })
@Controller('projects/:projectId/milestones')
export class RoadmapController {
  constructor(private readonly roadmap: RoadmapService) {}
  @Get() @ApiOkResponse({ type: MilestoneListDto })
  list(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Query() query: ListFeaturesDto) { return this.roadmap.list(req.userId!, projectId, query); }
  @Post() @ApiCreatedResponse({ type: MilestoneDto })
  create(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Body() input: CreateMilestoneDto) { return this.roadmap.create(req.userId!, projectId, input); }
  @Patch(':id') @ApiOkResponse({ type: MilestoneDto })
  update(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Param('id', new ParseUUIDPipe()) id: string, @Body() input: UpdateMilestoneDto) { return this.roadmap.update(req.userId!, projectId, id, input); }
  @Delete(':id') @HttpCode(204) @ApiNoContentResponse({ description: 'Milestone deleted. Assigned MVP features are kept.' })
  remove(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Param('id', new ParseUUIDPipe()) id: string) { return this.roadmap.remove(req.userId!, projectId, id); }
}
