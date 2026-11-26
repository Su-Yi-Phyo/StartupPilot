import { IdentityController } from './identity.controller';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtGuard } from './jwt.guard';
import { jwtOptions } from './jwt.config';

@Module({
  imports: [ConfigModule, UsersModule, JwtModule.registerAsync({ imports: [ConfigModule], inject: [ConfigService], useFactory: jwtOptions })],
  controllers: [AuthController, IdentityController],
  providers: [AuthService, JwtGuard],
  exports: [JwtModule, JwtGuard],
})
export class AuthModule {}
