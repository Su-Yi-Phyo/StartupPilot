import { Body, Controller, Delete, Get, HttpCode, Patch, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiParam, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { CreateProjectDto, ListProjectsDto, ProjectDto, ProjectListDto, ProjectSummaryDto, UpdateProjectDto } from './project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@ApiUnauthorizedResponse({ description: 'Missing, invalid, or expired authentication.' })
@ApiBadRequestResponse({ description: 'Invalid project fields or pagination.' })
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Patch(':id')
  @ApiOkResponse({ type: ProjectDto })
  @ApiNotFoundResponse({ description: 'Project does not exist or belongs to another user.' })
  update(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() input: UpdateProjectDto) {
    return this.projects.update(request.userId!, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Project removed from the app. Its stored record and evaluation history are retained.' })
  @ApiNotFoundResponse({ description: 'Project does not exist or belongs to another user.' })
  remove(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.projects.remove(request.userId!, id);
  }

  @Post()
  @ApiCreatedResponse({ type: ProjectDto })
  create(@Req() request: AuthenticatedRequest, @Body() input: CreateProjectDto): Promise<ProjectDto> {
    return this.projects.create(request.userId!, input);
  }

  @Get()
  @ApiOkResponse({ type: ProjectListDto })
  list(@Req() request: AuthenticatedRequest, @Query() query: ListProjectsDto): Promise<ProjectListDto> {
    return this.projects.list(request.userId!, query);
  }

  @Get('summary')
  @ApiOkResponse({ type: ProjectSummaryDto })
  summary(@Req() request: AuthenticatedRequest): Promise<ProjectSummaryDto> {
    return this.projects.summary(request.userId!);
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiOkResponse({ type: ProjectDto })
  @ApiNotFoundResponse({ description: 'Project does not exist or belongs to another user.' })
  detail(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string): Promise<ProjectDto> {
    return this.projects.detail(request.userId!, id);
  }
}
