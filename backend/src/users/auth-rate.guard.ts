import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
@Injectable()
export class AuthRateGuard implements CanActivate {
  private readonly attempts = new Map<string, { count: number; expires: number }>();
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    if (this.config.get('AUTH_RATE_LIMIT_ENABLED') === false) return true;
    const req = context.switchToHttp().getRequest(); const now = Date.now();
    for (const [key, value] of this.attempts) if (value.expires <= now) this.attempts.delete(key);
    const key = `${req.ip}:${req.route?.path ?? req.path}`;
    const bucket = this.attempts.get(key) ?? { count: 0, expires: now + 600000 };
    if (this.attempts.size >= 10000 && !this.attempts.has(key)) throw new HttpException('Please try again later.', 429);
    bucket.count++; this.attempts.set(key, bucket);
    if (bucket.count > 20) throw new HttpException('Too many requests. Please try again later.', 429);
    return true;
  }
}
