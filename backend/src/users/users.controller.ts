import { AuthRateGuard } from './auth-rate.guard';
import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiConflictResponse, ApiCreatedResponse, ApiInternalServerErrorResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RegisteredUserDto, RegisterDto } from './register.dto';
import { UsersService } from './users.service';

@ApiTags('Authentication')
@Controller('auth')
@UseGuards(AuthRateGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post('register')
  @ApiOperation({ summary: 'Create an account' })
  @ApiCreatedResponse({ type: RegisteredUserDto })
  @ApiBadRequestResponse({ description: 'Invalid registration fields.' })
  @ApiConflictResponse({ description: 'Email is already registered.' })
  @ApiInternalServerErrorResponse({ description: 'Unable to create account.' })
  register(@Body() input: RegisterDto): Promise<RegisteredUserDto> {
    return this.users.register(input);
  }
}
