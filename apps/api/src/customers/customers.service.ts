import { verifyGoogleToken } from './google-token.js';
import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID, timingSafeEqual, createHmac, createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CustomerUpdateMailService } from './customer-update-mail.service.js';
import { staffMail } from '../admin/mail-template.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9][0-9 ()-]{5,38}$/;
function input(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Invalid request'); return value as Record<string, unknown>; }
function emailOf(value: unknown) { if (typeof value !== 'string' || value.length > 254 || !emailPattern.test(value.trim())) throw new BadRequestException('Enter a valid email address'); return value.trim().toLowerCase(); }
function nameOf(value: unknown) { if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 180) throw new BadRequestException('Enter your full name'); return value.trim(); }
function phoneOf(value: unknown) { if (typeof value !== 'string' || !phonePattern.test(value) || value.length > 40) throw new BadRequestException('Enter a valid phone number'); return value.trim(); }
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);
  constructor(private readonly db: PrismaService) {}
  private async limit(key: string, max: number, minutes: number) {
    const keyHash = tokenHash(`customer:${key}`);
    const ms = minutes * 60_000;
    const start = new Date(Math.floor(Date.now() / ms) * ms);
    const rows = await this.db.$queryRaw<{ count: number }[]>`
      INSERT INTO admin_rate_buckets (id, key_hash, window_start, count)
      VALUES (${randomUUID()}::uuid, ${keyHash}, ${start}, 1)
      ON CONFLICT (key_hash, window_start) DO UPDATE SET count = admin_rate_buckets.count + 1 RETURNING count`;
    if (!rows[0] || rows[0].count > max) throw new HttpException('Too many attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
  }
  private codeHash(email: string, code: string) { return createHmac('sha256', process.env.CUSTOMER_OTP_SECRET!).update(`${email}:${code}`).digest('hex'); }
  async start(body: unknown, ip: string) {
    const data = input(body);
    if (Object.keys(data).some(key => !['email', 'fullName', 'phone'].includes(key))) throw new BadRequestException('Unknown field');
    const email = emailOf(data.email);
    const signup = data.fullName !== undefined || data.phone !== undefined;
    const fullName = signup ? nameOf(data.fullName) : null;
    const phone = signup ? phoneOf(data.phone) : null;
    if (!process.env.CUSTOMER_OTP_SECRET || process.env.CUSTOMER_OTP_SECRET.length < 32 || !process.env.RESEND_API_KEY || !process.env.ADMIN_MAIL_FROM) throw new ServiceUnavailableException('Customer email verification is not configured');
    await this.limit(`start-ip:${ip}`, 12, 60);
    await this.limit(`start-email:${email}`, 5, 60);
    // Do not silently create an incomplete account through the sign-in screen.
    if (!signup && !await this.db.customer.findUnique({ where: { email }, select: { id: true } })) throw new BadRequestException('No account found. Create an account to continue.');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const challenge = await this.db.customerChallenge.create({ data: { email, codeHash: this.codeHash(email, code), fullName, phone, expiresAt: new Date(Date.now() + 10 * 60_000) }, select: { id: true } });
    let response: Response;
    try { response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.ADMIN_MAIL_FROM, to: [email], subject: 'Verify your Boss Dealer Autos account', ...staffMail({ heading: signup ? 'Create your account' : 'Sign in to your account', intro: 'Enter this code to verify your email and continue to your personal garage.', code, detail: 'This code expires in 10 minutes. Never share it with anyone. If you did not request it, you can ignore this email.' }) }), signal: AbortSignal.timeout(10_000) }); }
    catch { await this.db.customerChallenge.delete({ where: { id: challenge.id } }); throw new ServiceUnavailableException('Could not send verification email'); }
    if (!response.ok) { await this.db.customerChallenge.delete({ where: { id: challenge.id } }); throw new ServiceUnavailableException('Could not send verification email'); }
    return { challengeId: challenge.id, expiresInSeconds: 600 };
  }
  async verify(body: unknown, ip: string) {
    if (!process.env.CUSTOMER_OTP_SECRET || process.env.CUSTOMER_OTP_SECRET.length < 32) throw new ServiceUnavailableException('Customer email verification is not configured');
    await this.limit(`verify-ip:${ip}`, 20, 60);
    const data = input(body);
    if (Object.keys(data).some(key => !['challengeId', 'code'].includes(key)) || typeof data.challengeId !== 'string' || !/^[0-9a-f-]{36}$/i.test(data.challengeId) || typeof data.code !== 'string' || !/^\d{6}$/.test(data.code)) throw new BadRequestException('Enter the six-digit code');
    const challenge = await this.db.customerChallenge.findUnique({ where: { id: data.challengeId } });
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date() || challenge.attempts >= 5) throw new UnauthorizedException('Code expired or invalid');
    const actual = Buffer.from(this.codeHash(challenge.email, data.code), 'hex');
    const expected = Buffer.from(challenge.codeHash, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) { await this.db.customerChallenge.updateMany({ where: { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { attempts: { increment: 1 } } }); throw new UnauthorizedException('Code expired or invalid'); }
    const consumed = await this.db.customerChallenge.updateMany({ where: { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { consumedAt: new Date() } });
    if (!consumed.count) throw new UnauthorizedException('Code expired or invalid');
    return this.verifiedAccount(challenge.email, challenge.fullName, challenge.phone);
  }
  private async verifiedAccount(email: string, fullName: string | null, phone: string | null) {
    const existingCustomer = await this.db.customer.findUnique({ where: { email: email }, select: { id: true } });
    const customer = await this.db.customer.upsert({ where: { email: email }, create: { email: email, fullName: fullName, phone: phone, verifiedAt: new Date() }, update: { verifiedAt: new Date() } });
    // Only a verified email can claim legacy guest requests. Never match by unverified phone.
    await this.db.sellRequest.updateMany({ where: { customerId: null, sellerEmail: { equals: customer.email, mode: 'insensitive' } }, data: { customerId: customer.id } });
    await this.db.importRequest.updateMany({ where: { customerId: null, email: { equals: customer.email, mode: 'insensitive' } }, data: { customerId: customer.id } });
    await this.db.lead.updateMany({ where: { customerId: null, email: { equals: customer.email, mode: 'insensitive' } }, data: { customerId: customer.id } });
    const token = randomBytes(32).toString('base64url');
    await this.db.customerSession.create({ data: { customerId: customer.id, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60_000) } });
    if (!existingCustomer) await new CustomerUpdateMailService(this.db).notice(customer.email, 'Welcome to Boss Dealer Autos', 'Your account is ready. You can now track vehicle enquiries, selling requests and imports in your personal garage.', `welcome:${customer.id}`);
    return { token, customer: { id: customer.id, email: customer.email, fullName: customer.fullName, phone: customer.phone } };
  }
  async google(body: unknown, ip: string) {
    const data = input(body);
    if (Object.keys(data).some(key => key !== 'credential') || typeof data.credential !== 'string' || data.credential.length > 10000) throw new BadRequestException('Invalid Google credential');
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) throw new ServiceUnavailableException('Google sign-in is not configured');
    await this.limit(`google-ip:${ip}`, 20, 60);
    let payload;
    try { payload = await verifyGoogleToken(data.credential, audience); }
    catch { throw new UnauthorizedException('Google sign-in failed. Please try again.'); }
    if (!payload?.sub || !payload.email || payload.email_verified !== true) throw new UnauthorizedException('Use a verified Google email');
    // Google is authoritative for Gmail and verified Workspace domains. Other
    // addresses must use our email-code flow to prove current mailbox ownership.
    if (!payload.email.toLowerCase().endsWith('@gmail.com') && !payload.hd) throw new UnauthorizedException('Please use the email code option for this email address');
    const email = emailOf(payload.email);
    await this.limit(`google-email:${email}`, 10, 60);
    return this.verifiedAccount(email, payload.name?.slice(0, 180) || null, null);
  }
  async session(header: string | undefined) {
    const match = /^Bearer (\S+)$/i.exec(header ?? '');
    if (!match) throw new UnauthorizedException('Sign in to your customer account');
    const session = await this.db.customerSession.findUnique({ where: { tokenHash: tokenHash(match[1]!) }, include: { customer: true } });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) throw new UnauthorizedException('Your customer session has expired');
    return session;
  }
  async logout(header: string | undefined) { const session = await this.session(header); await this.db.customerSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } }); return { ok: true }; }
  async logoutOthers(header: string | undefined) {
    const session = await this.session(header);
    const result = await this.db.customerSession.updateMany({ where: { customerId: session.customerId, id: { not: session.id }, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
    return { revoked: result.count };
  }
  private accountView(customer: { id: string; email: string; fullName: string | null; phone: string | null; sellingUpdates: boolean; importUpdates: boolean; enquiryUpdates: boolean; marketingEmails: boolean }) {
    return { id: customer.id, email: customer.email, fullName: customer.fullName, phone: customer.phone, notifications: { sellingUpdates: customer.sellingUpdates, importUpdates: customer.importUpdates, enquiryUpdates: customer.enquiryUpdates, marketingEmails: customer.marketingEmails } };
  }
  async me(header: string | undefined) { const { customer } = await this.session(header); return this.accountView(customer); }
  async profile(header: string | undefined, body: unknown) {
    const { customer } = await this.session(header);
    const data = input(body);
    if (Object.keys(data).length !== 2 || !Object.hasOwn(data, 'fullName') || !Object.hasOwn(data, 'phone')) throw new BadRequestException('Provide your full name and phone number');
    const updated = await this.db.customer.update({ where: { id: customer.id }, data: { fullName: nameOf(data.fullName), phone: phoneOf(data.phone) } });
    return this.accountView(updated);
  }
  async notifications(header: string | undefined, body: unknown) {
    const { customer } = await this.session(header);
    const data = input(body);
    const fields = ['sellingUpdates', 'importUpdates', 'enquiryUpdates', 'marketingEmails'] as const;
    if (!Object.keys(data).length || Object.keys(data).some(key => !fields.includes(key as typeof fields[number]) || typeof data[key] !== 'boolean')) throw new BadRequestException('Invalid notification preferences');
    const updated = await this.db.customer.update({ where: { id: customer.id }, data: { sellingUpdates: data.sellingUpdates as boolean | undefined, importUpdates: data.importUpdates as boolean | undefined, enquiryUpdates: data.enquiryUpdates as boolean | undefined, marketingEmails: data.marketingEmails as boolean | undefined } });
    return this.accountView(updated);
  }
  async dashboard(header: string | undefined) {
    const { customer } = await this.session(header);
    // Verification claims earlier guest enquiries. Dashboard reads must never mutate records or depend on every section succeeding.
    const [selling, imports, enquiries] = await Promise.allSettled([
      this.db.sellRequest.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: 'desc' }, select: { reference: true, make: true, model: true, year: true, status: true, createdAt: true, updatedAt: true, images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true } } } }),
      this.db.importRequest.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: 'desc' }, select: { reference: true, preferredMake: true, preferredModel: true, status: true, createdAt: true, updatedAt: true } }),
      this.db.lead.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: 'desc' }, select: { id: true, status: true, createdAt: true, vehicle: { select: { make: true, model: true, year: true, slug: true } } } }),
    ]);
    for (const [section, result] of [['selling', selling], ['imports', imports], ['enquiries', enquiries]] as const) {
      if (result.status === 'rejected') {
        const cause: unknown = result.reason;
        const code = cause && typeof cause === 'object' && 'code' in cause ? String(cause.code) : cause instanceof Error ? cause.name : 'unknown';
        this.logger.error(`Customer dashboard ${section} query failed (${code})`);
      }
    }
    return {
      customer: { id: customer.id, email: customer.email, fullName: customer.fullName, phone: customer.phone },
      selling: selling.status === 'fulfilled' ? selling.value : [],
      imports: imports.status === 'fulfilled' ? imports.value : [],
      enquiries: enquiries.status === 'fulfilled' ? enquiries.value : [],
      unavailable: {
        selling: selling.status === 'rejected',
        imports: imports.status === 'rejected',
        enquiries: enquiries.status === 'rejected',
      },
    };
  }
  async createImport(header: string | undefined, body: unknown, ip: string) {
    const { customer } = await this.session(header);
    const data = input(body);
    const fields = ['preferredMake', 'preferredModel', 'yearMin', 'yearMax', 'condition', 'budgetMin', 'budgetMax', 'preferredColour', 'mileagePreference', 'preferredCountry', 'location', 'notes'] as const;
    if (Object.keys(data).some(key => !fields.includes(key as typeof fields[number]))) throw new BadRequestException('Unknown import field');
    const text = (key: typeof fields[number], max: number) => {
      const value = data[key];
      if (value === undefined || value === null || value === '') return null;
      if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`Invalid ${key}`);
      return value.trim();
    };
    const preferredMake = text('preferredMake', 100);
    if (!preferredMake) throw new BadRequestException('Enter a preferred make');
    const year = (key: 'yearMin' | 'yearMax') => {
      if (data[key] === undefined || data[key] === null || data[key] === '') return null;
      if (typeof data[key] !== 'number' || !Number.isInteger(data[key]) || (data[key] as number) < 1886 || (data[key] as number) > new Date().getFullYear() + 1) throw new BadRequestException(`Invalid ${key}`);
      return data[key] as number;
    };
    const yearMin = year('yearMin'), yearMax = year('yearMax');
    if (yearMin && yearMax && yearMin > yearMax) throw new BadRequestException('Minimum year exceeds maximum year');
    const amount = (key: 'budgetMin' | 'budgetMax') => {
      if (data[key] === undefined || data[key] === null || data[key] === '') return null;
      if (typeof data[key] !== 'string' || !/^[1-9]\d{0,12}(?:\.\d{1,2})?$/.test(data[key])) throw new BadRequestException(`Invalid ${key}`);
      return data[key] as string;
    };
    const budgetMin = amount('budgetMin'), budgetMax = amount('budgetMax');
    if (budgetMin && budgetMax && Number(budgetMin) > Number(budgetMax)) throw new BadRequestException('Minimum budget exceeds maximum budget');
    const mileage = data.mileagePreference;
    if (mileage !== undefined && mileage !== null && (!Number.isInteger(mileage) || (mileage as number) < 0 || (mileage as number) > 2_147_483_647)) throw new BadRequestException('Invalid mileage preference');
    const customerName = nameOf(customer.fullName);
    const phone = phoneOf(customer.phone);
    await this.limit(`import-ip:${ip}`, 10, 60);
    await this.limit(`import-customer:${customer.id}`, 5, 24 * 60);
    const created = await this.db.importRequest.create({ data: {
      reference: `IMP-${randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`,
      customerId: customer.id, customerName, phone, email: customer.email,
      preferredMake, preferredModel: text('preferredModel', 100), yearMin, yearMax,
      condition: text('condition', 60), budgetMin, budgetMax, preferredColour: text('preferredColour', 60),
      mileagePreference: mileage == null ? null : mileage as number,
      preferredCountry: text('preferredCountry', 100), location: text('location', 160), notes: text('notes', 2000),
    }, select: { reference: true, status: true, createdAt: true } });
    await new CustomerUpdateMailService(this.db).submitted('imports', customer.email, created.reference);
    return created;
  }
  async importDetail(header: string | undefined, reference: string) {
    const { customer } = await this.session(header);
    if (!/^IMP-[A-F0-9]{16}$/.test(reference)) throw new NotFoundException('Import request not found');
    const request = await this.db.importRequest.findFirst({ where: { reference, customerId: customer.id }, select: {
      reference: true, preferredMake: true, preferredModel: true, yearMin: true, yearMax: true,
      condition: true, budgetMin: true, budgetMax: true, currency: true, preferredColour: true,
      mileagePreference: true, preferredCountry: true, location: true, notes: true,
      status: true, createdAt: true, updatedAt: true,
      history: { orderBy: { createdAt: 'asc' }, select: { toStatus: true, createdAt: true } },
    } });
    if (!request) throw new NotFoundException('Import request not found');
    return request;
  }
  async selling(header: string | undefined, reference: string) {
    const { customer } = await this.session(header);
    if (!/^SELL-[A-F0-9]{16}$/.test(reference)) throw new NotFoundException('Selling request not found');
    const request = await this.db.sellRequest.findFirst({ where: { reference, customerId: customer.id }, select: {
      reference: true, make: true, model: true, trim: true, year: true, condition: true, mileage: true,
      transmission: true, fuelType: true, colour: true, sellerLocation: true, expectedPrice: true,
      status: true, createdAt: true, updatedAt: true,
      images: { orderBy: { sortOrder: 'asc' }, select: { url: true } },
      history: { where: { kind: 'STATUS' }, orderBy: { createdAt: 'asc' }, select: { toStatus: true, createdAt: true } },
    } });
    if (!request) throw new NotFoundException('Selling request not found');
    return request;
  }
  async enquiry(header: string | undefined, id: string) {
    const { customer } = await this.session(header);
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFoundException('Enquiry not found');
    const enquiry = await this.db.lead.findFirst({ where: { id, customerId: customer.id }, select: {
      id: true, status: true, message: true, createdAt: true, updatedAt: true,
      vehicle: { select: { make: true, model: true, year: true, slug: true } },
    } });
    if (!enquiry) throw new NotFoundException('Enquiry not found');
    const changes = await this.db.auditLog.findMany({ where: { entityType: 'Lead', entityId: id, action: 'lead.status' }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { newValues: true, createdAt: true } });
    return { ...enquiry, history: changes.map(change => ({ status: (change.newValues as { status?: string } | null)?.status, createdAt: change.createdAt })).filter(change => change.status) };
  }
}
