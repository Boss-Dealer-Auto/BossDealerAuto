import { afterEach, describe, expect, it, vi } from 'vitest';
import { PasswordMailService } from './password-mail.service.js';
import { staffMail } from './mail-template.js';

describe('admin email delivery', () => {
  const original = { ...process.env };
  afterEach(() => { process.env = { ...original }; vi.unstubAllGlobals(); });

  it('renders branded HTML and text without accepting HTML from input', () => {
    const mail = staffMail({ heading: 'Verify', intro: '<script>alert(1)</script>', code: '123456', detail: 'Expires soon' });
    expect(mail.html).toContain('Boss Dealer');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).not.toContain('<script>');
    expect(mail.text).toContain('123456');
  });

  it('sends email even if the old console flag is enabled', async () => {
    process.env.RESEND_API_KEY = 'test-key'; process.env.ADMIN_MAIL_FROM = 'staff@example.com'; process.env.FRONTEND_URL = 'https://example.com';
    process.env.NODE_ENV = 'development'; process.env.ADMIN_MFA_CONSOLE_OTP = 'true';
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetch);
    const log = vi.spyOn(console, 'log');
    try {
      await new PasswordMailService().sendMfaCode('user@example.com', '123456');
      expect(fetch).toHaveBeenCalledOnce();
      const payload = JSON.parse((fetch.mock.calls[0]?.[1] as RequestInit).body as string) as { html: string; text: string };
      expect(payload.html).toContain('123456');
      expect(payload.text).toContain('123456');
      expect(log).not.toHaveBeenCalled();
    } finally { log.mockRestore(); }
  });

  it('fails when delivery is unavailable instead of logging a code', async () => {
    delete process.env.RESEND_API_KEY; process.env.ADMIN_MFA_CONSOLE_OTP = 'true'; process.env.NODE_ENV = 'development';
    expect(new PasswordMailService().mfaConfigured).toBe(false);
    await expect(new PasswordMailService().sendMfaCode('user@example.com', '123456')).rejects.toThrow('not configured');
  });
});
