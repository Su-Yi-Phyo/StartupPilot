import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { FinancialAssumptionsDto, FinancialResultsDto, FinancialScenarioDto, SaveFinancialDto } from './financial.dto';
import { FinancialService } from './financial.service';

@ApiTags('Business Model') @ApiBearerAuth() @UseGuards(JwtGuard)
@ApiUnauthorizedResponse({ description: 'Invalid or expired token.' })
@ApiNotFoundResponse({ description: 'Project not found or inaccessible.' })
@ApiBadRequestResponse({ description: 'Invalid assumptions. Amounts must be non-negative with at most two decimals; customers must be a whole number.' })
@Controller('projects/:projectId/business-model/financials')
export class FinancialController {
  constructor(private readonly financials: FinancialService) {}
  @Get() @ApiOkResponse({ type: FinancialScenarioDto, description: 'Saved assumptions and calculated results; null before first save. No AI call.' })
  get(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) id: string) { return this.financials.get(req.userId!, id); }
  @Post('preview') @HttpCode(200) @ApiOkResponse({ type: FinancialResultsDto, description: 'Calculates an unsaved monthly scenario. No AI call or database write.' })
  preview(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) id: string, @Body() input: FinancialAssumptionsDto) { return this.financials.preview(req.userId!, id, input); }
  @Put() @ApiOkResponse({ type: FinancialScenarioDto }) @ApiConflictResponse({ description: 'Assumptions changed in another session; reload before saving.' })
  save(@Req() req: AuthenticatedRequest, @Param('projectId', new ParseUUIDPipe()) id: string, @Body() input: SaveFinancialDto) { return this.financials.save(req.userId!, id, input); }
}
