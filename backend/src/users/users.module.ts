import { ConfigModule } from '@nestjs/config';
import { EmailService } from './email.service';
import { VerificationService } from './verification.service';
import { AuthRateGuard } from './auth-rate.guard';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordService } from './password.service';
import { User } from './user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [UsersService, PasswordService, EmailService, VerificationService, AuthRateGuard],
  exports: [UsersService, PasswordService, EmailService, VerificationService, AuthRateGuard, TypeOrmModule],
})
export class UsersModule {}
