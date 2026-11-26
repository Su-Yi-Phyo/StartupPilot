import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiGatewayTimeoutResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiServiceUnavailableResponse, ApiTags, ApiTooManyRequestsResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { ListProjectsDto } from '../projects/project.dto';
import { IdeaValidationService } from './idea-validation.service';
import { StartValidationDto, ValidationHistoryDto, ValidationListDto, ValidationResponseDto } from './validation.dto';

@ApiTags('Idea Validation')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@ApiParam({ name: 'id', type: String, format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'Missing or invalid authentication.' })
@ApiNotFoundResponse({ description: 'Project does not exist or belongs to another user.' })
@ApiBadRequestResponse({ description: 'Invalid input or missing external-processing acknowledgement.' })
@Controller('projects/:id/validations')
export class IdeaValidationController {
  constructor(private readonly validations: IdeaValidationService) {}

  @Post()
  @ApiOperation({ summary: 'Evaluate the saved project brief with Gemini', description: 'Sends the saved brief to the configured external AI provider. With AI_PROVIDER=gateway, the brief is sent to 1gw.gwai.cloud and its upstream provider; otherwise it is sent directly to Google. Use non-sensitive information only. An AI assessment is not verified market research. Cooldown is 60 seconds from each attempted provider request; concurrency and cooldown controls are local to this backend process.' })
  @ApiCreatedResponse({ type: ValidationResponseDto })
  @ApiConflictResponse({ description: 'Evaluation already running.' })
  @ApiTooManyRequestsResponse({ description: 'Local cooldown or Gemini quota exceeded.' })
  @ApiBadGatewayResponse({ description: 'Provider returned an invalid, blocked, or incomplete result.' })
  @ApiServiceUnavailableResponse({ description: 'Gemini unconfigured or unavailable.' })
  @ApiGatewayTimeoutResponse({ description: 'Gemini exceeded the 45-second timeout.' })
  create(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() _input: StartValidationDto) {
    return this.validations.create(request.userId!, id);
  }

  @Get()
  @ApiOkResponse({ type: ValidationListDto })
  list(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Query() query: ListProjectsDto) {
    return this.validations.list(request.userId!, id, query);
  }
  @Get('history') @ApiOkResponse({ type: ValidationHistoryDto })
  @ApiOperation({ summary: 'Read up to 200 recent score points, the earliest score and latest saved evaluation. No AI call.' })
  history(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.validations.history(request.userId!, id); }
  @Get(':evaluationId') @ApiOkResponse({ type: ValidationResponseDto })
  detail(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Param('evaluationId', new ParseUUIDPipe()) evaluationId: string) { return this.validations.detail(request.userId!, id, evaluationId); }
}
