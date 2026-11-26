import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest, JwtGuard } from '../auth/jwt.guard';
import { ListProjectsDto } from '../projects/project.dto';
import { CreateAssumptionValidationDto, UpdateAssumptionValidationDto } from './assumption-validation.dto';
import { AssumptionValidationService } from './assumption-validation.service';
@ApiTags('Assumption Validation') @ApiBearerAuth() @UseGuards(JwtGuard)
@Controller('projects/:id/assumption-validations')
export class AssumptionValidationController {
  constructor(private readonly tracker: AssumptionValidationService) {}
  @Get() list(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Query() query: ListProjectsDto) { return this.tracker.list(req.userId!, id, query); }
  @Post() create(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() input: CreateAssumptionValidationDto) { return this.tracker.create(req.userId!, id, input); }
  @Patch(':recordId') update(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Param('recordId', new ParseUUIDPipe()) recordId: string, @Body() input: UpdateAssumptionValidationDto) { return this.tracker.update(req.userId!, id, recordId, input); }
}
