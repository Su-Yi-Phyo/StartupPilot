import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PasswordService } from '../users/password.service';
import { RegisteredUserDto } from '../users/register.dto';
import { UsersService } from '../users/users.service';
import { LoginDto, LoginResponseDto } from './login.dto';
import { ACCESS_TOKEN_SECONDS } from './jwt.config';
import { ChangePasswordDto, UpdateProfileDto } from './account.dto';

const DUMMY_HASH = `scrypt$131072$8$1$${'0'.repeat(32)}$${'0'.repeat(128)}`;

@Injectable()
export class AuthService {
  constructor(private readonly users: UsersService, private readonly passwords: PasswordService,
    private readonly jwt: JwtService) {}

  updateProfile(id: string, input: UpdateProfileDto): Promise<RegisteredUserDto> {
    return this.users.updateProfile(id, input.name);
  }

  changePassword(id: string, input: ChangePasswordDto): Promise<void> {
    return this.users.changePassword(id, input.currentPassword, input.newPassword);
  }

  async login(input: LoginDto): Promise<LoginResponseDto> {
    const user = await this.users.findForAuthentication(input.email);
    const matches = await this.passwords.verify(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !matches) throw new UnauthorizedException('Invalid email or password.');
    if (!user.emailVerifiedAt) throw new ForbiddenException('Confirm your email before signing in.');
    return {
      accessToken: await this.jwt.signAsync({ sub: user.id }),
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_SECONDS,
      user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
    };
  }

  async currentUser(id: string): Promise<RegisteredUserDto> {
    const user = await this.users.findById(id);
    if (!user) throw new UnauthorizedException('Invalid or expired access token.');
    return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
  }
}
