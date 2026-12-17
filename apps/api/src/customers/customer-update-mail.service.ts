import { NotificationsService } from '../notifications/notifications.service.js';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { staffMail } from '../admin/mail-template.js';

type Kind = 'selling' | 'imports' | 'enquiries';
const preferences = { selling: 'sellingUpdates', imports: 'importUpdates', enquiries: 'enquiryUpdates' } as const;

@Injectable()
export class CustomerUpdateMailService {
  private readonly logger = new Logger(CustomerUpdateMailService.name);
  constructor(private readonly db: PrismaService) {}

  private async inAppSubmission(kind: Kind, email: string | null, reference: string) {
    const notifications = new NotificationsService(this.db);
    try {
      if (email) await notifications.create('customer', email, 'Request received', `We received your ${kind} request. Reference: ${reference}.`, `/account/${kind}/${reference}`, `submitted:${kind}:${reference}`);
      const permission = { selling: 'sell_requests.read', imports: 'import_requests.read', enquiries: 'leads.read' }[kind];
      const staff = await this.db.adminUser.findMany({ where: { isActive: true, roles: { some: { role: { permissions: { some: { permission: { code: permission } } } } } } }, select: { email: true } });
      const href = { selling: '/dev/admin/sell-requests', imports: '/dev/admin/import-requests', enquiries: '/dev/admin/leads' }[kind];
      for (const user of staff) await notifications.create('staff', user.email, `New ${kind} request`, `A new request is ready for review. Reference: ${reference}.`, href, `submitted:${kind}:${reference}`);
    } catch { this.logger.error('Could not save submission notifications'); }
  }

  async submitted(kind: Kind, email: string | null, reference: string) {
    await this.inAppSubmission(kind, email, reference);
    const label = { selling: 'selling request', imports: 'import request', enquiries: 'vehicle enquiry' }[kind];
    if (email) await this.notice(email, `We received your ${label}`, `Your ${label} has been received. Reference: ${reference}. Our team will review it and contact you.`, `received:${kind}:${reference}`);
    const recipients = (process.env.STAFF_NOTIFICATION_EMAILS ?? '').split(',').map(value => value.trim()).filter(Boolean);
    for (const recipient of recipients) await this.notice(recipient, `New ${label}`, `A new ${label} is ready for review. Reference: ${reference}. Sign in to the staff dashboard to review it.`, `staff:${kind}:${reference}:${recipient}`);
  }

  async notice(email: string, subject: string, intro: string, key: string) {
    try {
      const audience = key.startsWith('welcome:') ? 'customer' : key.startsWith('password-') || key.startsWith('mfa-') ? 'staff' : null;
      if (audience) await new NotificationsService(this.db).create(audience, email, subject, intro, audience === 'staff' ? '/dev/admin/security' : '/account', key);
    } catch { this.logger.error('Could not save account notification'); }
    if (!process.env.RESEND_API_KEY || !process.env.ADMIN_MAIL_FROM) {
      this.logger.error('Notification email delivery is not configured');
      return;
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
          body: JSON.stringify({ from: process.env.ADMIN_MAIL_FROM, to: [email], subject, ...staffMail({ heading: subject, intro, detail: 'Boss Dealer Autos — Drive Assured' }) }),
          signal: AbortSignal.timeout(10_000),
        });
        if (response.ok) return;
        if (response.status !== 429 && response.status < 500) break;
      } catch { /* Retry transient delivery failures with the same idempotency key. */ }
    }
    this.logger.error(`Notification delivery failed (${key})`);
  }

  async status(kind: Kind, customerId: string | null, reference: string, status: string) {
    if (!customerId) return;
    try {
    const customer = await this.db.customer.findUnique({ where: { id: customerId }, select: { email: true, sellingUpdates: true, importUpdates: true, enquiryUpdates: true } });
    if (!customer) return;
    await new NotificationsService(this.db).create('customer', customer.email, 'Request status updated', `Your ${kind} request is now ${status.toLowerCase().replaceAll('_', ' ')}.`, `/account/${kind}/${reference}`, `status:${kind}:${reference}:${status}`);
    if (!customer[preferences[kind]]) return;
    if (!process.env.RESEND_API_KEY || !process.env.ADMIN_MAIL_FROM || !process.env.FRONTEND_URL) {
      this.logger.error(`Customer ${kind} status email is not configured (${reference})`);
      return;
    }
    const route = kind === 'enquiries' ? `enquiries/${reference}` : `${kind}/${reference}`;
    const label = { selling: 'selling request', imports: 'import request', enquiries: 'vehicle enquiry' }[kind];
    const url = new URL(`/account/${route}`, process.env.FRONTEND_URL).toString();
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: process.env.ADMIN_MAIL_FROM, to: [customer.email], subject: `Update on your Boss Dealer ${label}`,
          ...staffMail({ heading: 'Your request has an update', intro: `Your ${label} is now ${status.toLowerCase().replaceAll('_', ' ')}.`, action: { label: 'View your request', url }, detail: 'Sign in to see your request and its progress.' }) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) this.logger.error(`Customer ${kind} status email failed (${response.status}, ${reference})`);
    } catch (error) {
      this.logger.error(`Customer ${kind} status email failed (${reference})`, error instanceof Error ? error.stack : undefined);
    }
    } catch (error) {
      this.logger.error(`Customer ${kind} email preparation failed (${reference})`, error instanceof Error ? error.stack : undefined);
    }
  }
}
