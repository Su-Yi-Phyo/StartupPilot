import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
@Injectable()
export class EmailService {
  constructor(private readonly config: ConfigService) {}
  required() { return this.config.get('EMAIL_VERIFICATION_REQUIRED') !== false && this.config.get('EMAIL_VERIFICATION_REQUIRED') !== 'false'; }
  ready() { try { this.settings(); return true; } catch { return false; } }
  private settings() {
    const user = this.config.get<string>('GMAIL_USER')?.trim();
    const pass = this.config.get<string>('GMAIL_APP_PASSWORD')?.replace(/\s/g, '');
    if (!user || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user) || !pass) throw new ServiceUnavailableException('Email registration is not configured.');
    return { user, pass };
  }
  ensureConfigured() { this.settings(); }
  async verification(email: string, code: string) {
    const { user, pass } = this.settings();
    const transport = nodemailer.createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 10000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    try {
      const result = await transport.sendMail({ from: { name: 'StartupPilot', address: user }, to: email,
        subject: 'Confirm your StartupPilot email',
        text: `Your StartupPilot confirmation code is: ${code}\n\nEnter this six-digit code on the email confirmation page to finish creating your account. It expires in 10 minutes and can be used once. You have up to five attempts.\n\nIf you did not request this, ignore this email. Never share your code.`,
      });
      if (!result.accepted?.length) throw new Error('Message not accepted');
    } catch { throw new ServiceUnavailableException('The confirmation email could not be sent. Please request another code later.'); }
    finally { transport.close(); }
  }
}
