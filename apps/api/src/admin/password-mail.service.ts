import { Injectable } from '@nestjs/common';
import { staffMail, type StaffMailContent } from './mail-template.js';

@Injectable()
export class PasswordMailService {
  get configured() { return Boolean(process.env.RESEND_API_KEY && process.env.ADMIN_MAIL_FROM && process.env.FRONTEND_URL); }
  get mfaConfigured() { return this.configured; }
  private async send(email: string, subject: string, content: StaffMailContent) {
    if (!this.configured) throw new Error('Admin email delivery is not configured');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.ADMIN_MAIL_FROM, to: [email], subject, ...staffMail(content) }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Admin email delivery failed (${response.status})`);
  }
  async sendInvitation(email: string, token: string, name: string, expiresAt: Date) {
    const url = new URL('/dev/admin/accept-invitation', process.env.FRONTEND_URL);
    // Fragment stays client-side; the web app removes it from browser history after reading it.
    url.hash = new URLSearchParams({ token }).toString();
    await this.send(email, 'Your Boss Dealer staff invitation', { heading: 'You are invited', intro: `Hello ${name}, you have been invited to the Boss Dealer Autos staff workspace. Set your password to get started.`, action: { label: 'Accept invitation', url: url.toString() }, detail: `This invitation expires ${expiresAt.toISOString()}. If you were not expecting it, you can ignore this email.` });
  }
  async sendReset(email: string, token: string): Promise<void> {
    const url = new URL('/dev/admin/reset-password/confirm', process.env.FRONTEND_URL);
    url.hash = new URLSearchParams({ token }).toString();
    await this.send(email, 'Reset your Boss Dealer staff password', { heading: 'Reset your password', intro: 'We received a request to reset your staff password.', action: { label: 'Reset password', url: url.toString() }, detail: 'This link expires in 30 minutes. If you did not request it, you can ignore this email.' });
  }
  async sendMfaCode(email: string, code: string) {
    await this.send(email, 'Your Boss Dealer sign-in code', { heading: 'Your verification code', intro: 'Use this code to verify your Boss Dealer Autos staff sign-in or security change.', code, detail: 'This code expires in 5 minutes. Never share it with anyone. If you did not request it, you can ignore this email.' });
  }
}
