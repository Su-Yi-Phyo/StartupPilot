import { Body, Controller, Get, HttpCode, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { ChangePasswordDto, UpdateProfileDto } from './account.dto';
import { RegisteredUserDto } from '../users/register.dto';
import { AuthService } from './auth.service';
import { AuthenticatedRequest, JwtGuard } from './jwt.guard';
import { LoginDto, LoginResponseDto } from './login.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Patch('me')
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update your profile name; email remains read-only' })
  @ApiOkResponse({ type: RegisteredUserDto })
  @ApiBadRequestResponse({ description: 'Name must contain 1–100 characters after trimming. Other fields are rejected.' })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, or expired token, or account no longer exists.' })
  updateProfile(@Req() request: AuthenticatedRequest, @Body() input: UpdateProfileDto): Promise<RegisteredUserDto> {
    return this.auth.updateProfile(request.userId!, input);
  }

  @Post('change-password')
  @HttpCode(204)
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change your password after verifying the current password', description: 'New password: 12–128 characters without whitespace. Existing access tokens remain valid until their one-hour expiry.' })
  @ApiNoContentResponse({ description: 'Password changed. Use the new password for subsequent sign-ins.' })
  @ApiBadRequestResponse({ description: 'Invalid input, incorrect current password, or unchanged password.' })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, or expired token, or account no longer exists.' })
  @ApiConflictResponse({ description: 'Another password change completed during this request.' })
  changePassword(@Req() request: AuthenticatedRequest, @Body() input: ChangePasswordDto): Promise<void> {
    return this.auth.changePassword(request.userId!, input);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in and receive a one-hour access token' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid login fields.' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password.' })
  login(@Body() input: LoginDto): Promise<LoginResponseDto> {
    return this.auth.login(input);
  }

  @Get('me')
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated user' })
  @ApiOkResponse({ type: RegisteredUserDto })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, or expired token.' })
  currentUser(@Req() request: AuthenticatedRequest): Promise<RegisteredUserDto> {
    return this.auth.currentUser(request.userId!);
  }
}
