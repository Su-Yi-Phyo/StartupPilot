import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { VerificationService } from '../users/verification.service';
import { EmailService } from '../users/email.service';
import { AuthRateGuard } from '../users/auth-rate.guard';
import { ConfirmEmailDto, ResendEmailDto } from './identity.dto';
@ApiTags('Authentication') @Controller('auth')
export class IdentityController {
  constructor(private readonly verification: VerificationService, private readonly mail: EmailService) {}
  @Get('providers') providers() { return { emailVerificationRequired: this.mail.required(), emailRegistrationReady: !this.mail.required() || this.mail.ready() }; }
  @Post('verify-email') @HttpCode(200) @UseGuards(AuthRateGuard) @ApiOperation({ summary: 'Confirm a single-use six-digit email code within 10 minutes; five attempts maximum per code' })
  confirm(@Body() input: ConfirmEmailDto) { return this.verification.confirm(input.email, input.code); }
  @Post('resend-verification') @HttpCode(200) @UseGuards(AuthRateGuard)
  resend(@Body() input: ResendEmailDto) { return this.verification.resend(input.email); }
}
