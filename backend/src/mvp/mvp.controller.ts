import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { CreateFeatureDto, FeatureDto, FeatureListDto, ListFeaturesDto, UpdateFeatureDto } from './mvp.dto';
import { MvpService } from './mvp.service';
@ApiTags('MVP Planner') @ApiBearerAuth() @UseGuards(JwtGuard)
@ApiUnauthorizedResponse({ description: 'Invalid or expired access token.' })
@ApiNotFoundResponse({ description: 'Project or feature not found, or inaccessible to this account.' })
@ApiBadRequestResponse({ description: 'Invalid fields, UUID, or pagination.' })
@Controller('projects/:projectId/features')
export class MvpController {
  constructor(private readonly mvp: MvpService) {}
  @Get() @ApiOkResponse({ type: FeatureListDto })
  list(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Query() query: ListFeaturesDto) { return this.mvp.list(req.userId!, projectId, query); }
  @Post() @ApiCreatedResponse({ type: FeatureDto })
  create(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Body() input: CreateFeatureDto) { return this.mvp.create(req.userId!, projectId, input); }
  @Patch(':id') @ApiOkResponse({ type: FeatureDto })
  update(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Param('id', new ParseUUIDPipe()) id: string, @Body() input: UpdateFeatureDto) { return this.mvp.update(req.userId!, projectId, id, input); }
  @Delete(':id') @HttpCode(204) @ApiNoContentResponse({ description: 'Feature deleted.' })
  remove(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Param('id', new ParseUUIDPipe()) id: string) { return this.mvp.remove(req.userId!, projectId, id); }
}
