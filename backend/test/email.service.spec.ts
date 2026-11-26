import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { EmailService } from '../src/users/email.service';
afterEach(() => jest.restoreAllMocks());
describe('Gmail confirmation email delivery', () => {
  it('fails closed without Gmail credentials', () => {
    const service = new EmailService(new ConfigService({}));
    expect(service.required()).toBe(true); expect(service.ready()).toBe(false); expect(() => service.ensureConfigured()).toThrow('not configured');
  });
  it('uses Gmail TLS transport and emails a code without credentials or links', async () => {
    const sendMail = jest.fn().mockResolvedValue({ accepted: ['user@example.com'] }), close = jest.fn();
    const create = jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail, close } as unknown as ReturnType<typeof nodemailer.createTransport>);
    const service = new EmailService(new ConfigService({ GMAIL_USER: 'sender@gmail.com', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' }));
    await service.verification('user@example.com', '012345');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: 'sender@gmail.com', pass: 'abcdefghijklmnop' }, disableFileAccess: true, disableUrlAccess: true }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ from: { name: 'StartupPilot', address: 'sender@gmail.com' }, to: 'user@example.com', text: expect.stringContaining('012345') }));
    expect(sendMail.mock.calls[0][0].text).toContain('10 minutes'); expect(sendMail.mock.calls[0][0].text).not.toContain('abcdefghijklmnop'); expect(close).toHaveBeenCalled();
  });
  it('does not expose raw SMTP failures', async () => {
    const close = jest.fn();
    jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail: jest.fn().mockRejectedValue(new Error('Private SMTP auth details')), close } as unknown as ReturnType<typeof nodemailer.createTransport>);
    const service = new EmailService(new ConfigService({ GMAIL_USER: 'sender@gmail.com', GMAIL_APP_PASSWORD: 'test-app-password' }));
    await expect(service.verification('user@example.com', '123456')).rejects.toThrow('could not be sent'); expect(close).toHaveBeenCalled();
  });
});
