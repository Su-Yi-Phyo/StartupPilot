import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { CanvasDto, CanvasSuggestionsDto, GenerateCanvasDto, UpdateCanvasDto } from './canvas.dto';
import { CanvasService } from './canvas.service';
import { CanvasAiService } from './canvas-ai.service';
@ApiTags('Business Model') @ApiBearerAuth() @UseGuards(JwtGuard)
@ApiUnauthorizedResponse({ description: 'Invalid or expired token.' }) @ApiNotFoundResponse({ description: 'Project not found or inaccessible.' }) @ApiBadRequestResponse({ description: 'Invalid sections, version, or project ID.' })
@Controller('projects/:projectId/business-model')
export class CanvasController {
  constructor(private readonly canvas: CanvasService, private readonly ai: CanvasAiService) {}
  @Post('suggestions') @ApiCreatedResponse({ type: CanvasSuggestionsDto, description: 'Draft suggestions only. Sends saved brief, latest evaluation, and canvas notes to the configured external provider. Generation uses credit, has a 45-second deadline, and at most one retry for malformed output. Cooldown is 60 seconds per project in this backend process. Does not modify the saved canvas.' })
  generate(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Body() _input: GenerateCanvasDto) { return this.ai.generate(req.userId!, projectId); }
  @Get('generation-context') @ApiOkResponse({ description: 'Read the owned saved context used for generation setup. No AI request or writes.' })
  context(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string) { return this.ai.context(req.userId!, projectId); }
  @Get() @ApiOkResponse({ type: CanvasDto, description: 'Nine sections, initially empty. Reading does not create a stored canvas.' })
  get(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string) { return this.canvas.get(req.userId!, projectId); }
  @Patch() @ApiOkResponse({ type: CanvasDto }) @ApiConflictResponse({ description: 'Canvas version changed; reload before saving.' })
  update(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) projectId: string, @Body() input: UpdateCanvasDto) { return this.canvas.update(req.userId!, projectId, input); }
}
