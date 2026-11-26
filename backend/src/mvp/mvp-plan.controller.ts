import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { ApplyMvpDto, GenerateMvpDto } from './mvp-plan.dto';
import { MvpPlanService } from './mvp-plan.service';
@ApiTags('MVP Planner') @ApiBearerAuth() @UseGuards(JwtGuard)
@Controller('projects/:id/mvp-plan')
export class MvpPlanController {
  constructor(private readonly service: MvpPlanService) {}
  @Get() get(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.service.get(req.userId!, id); }
  @Post('suggestions') @ApiOperation({ summary: 'Draft an MVP plan', description: 'Sends saved brief, canvas, latest evaluation and up to 100 existing features to the configured external AI provider. Explicit acknowledgement required. Uses credit, 45-second deadline, at most one malformed-output retry, 60-second process-local cooldown. Does not save.' })
  generate(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() _body: GenerateMvpDto) { return this.service.generate(req.userId!, id); }
  @Post('apply') @ApiOperation({ summary: 'Save reviewed plan and add selected features atomically', description: 'Requires current plan version. New features start To Do. Exact case-insensitive existing titles are skipped; existing features are never overwritten.' })
  apply(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: ApplyMvpDto) { return this.service.apply(req.userId!, id, body); }
}
