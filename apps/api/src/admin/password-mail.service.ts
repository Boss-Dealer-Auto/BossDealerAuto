import { Injectable } from '@nestjs/common';

@Injectable()
export class PasswordMailService {
  get configured() { return Boolean(process.env.RESEND_API_KEY && process.env.ADMIN_MAIL_FROM && process.env.FRONTEND_URL); }
  get mfaConfigured() { return this.configured || process.env.NODE_ENV === 'development' && process.env.ADMIN_MFA_CONSOLE_OTP === 'true'; }
  private async send(email: string, subject: string, text: string) {
    if (!this.configured) throw new Error('Admin email delivery is not configured');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.ADMIN_MAIL_FROM, to: [email], subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Admin email delivery failed (${response.status})`);
  }
  async sendInvitation(email: string, token: string, name: string, expiresAt: Date) {
    const url = new URL('/dev/admin/accept-invitation', process.env.FRONTEND_URL);
    // Fragment stays client-side; the web app removes it from browser history after reading it.
    url.hash = new URLSearchParams({ token }).toString();
    await this.send(email, 'Your Boss Dealer staff invitation', `Hello ${name},\n\nYou have been invited to the Boss Dealer Autos staff workspace. Open this link to create your password:\n${url.toString()}\n\nThis invitation expires ${expiresAt.toISOString()}. If you were not expecting it, ignore this email.`);
  }
  async sendReset(email: string, token: string): Promise<void> {
    const url = new URL('/dev/admin/reset-password/confirm', process.env.FRONTEND_URL);
    url.hash = new URLSearchParams({ token }).toString();
    await this.send(email, 'Reset your Boss Dealer staff password', `Open this link to reset your staff password:\n${url.toString()}\n\nThis link expires in 30 minutes. If you did not request it, ignore this email.`);
  }
  async sendMfaCode(email: string, code: string) {
    if (process.env.NODE_ENV === 'development' && process.env.ADMIN_MFA_CONSOLE_OTP === 'true') {
      console.log(`[LOCAL MFA OTP] ${email}: ${code} (expires in 5 minutes)`);
      return;
    }
    await this.send(email, 'Your Boss Dealer sign-in code', `Your Boss Dealer verification code is ${code}. It expires in 5 minutes. If you did not request it, you can ignore this email.`);
  }
}
