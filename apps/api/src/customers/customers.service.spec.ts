import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { CustomersService } from './customers.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('customer dashboard ownership', () => {
  it('scopes import details to the signed-in customer and hides staff notes', async () => {
    const customer = { id: '11111111-1111-4111-8111-111111111111' };
    const db = { customerSession: { findUnique: vi.fn().mockResolvedValue({ customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }) }, importRequest: { findFirst: vi.fn().mockResolvedValue(null) } };
    const service = new CustomersService(db as unknown as PrismaService);
    await expect(service.importDetail('Bearer valid', 'IMP-1234567890ABCDEF')).rejects.toThrow(NotFoundException);
    expect(db.importRequest.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { customerId: customer.id, reference: 'IMP-1234567890ABCDEF' }, select: expect.objectContaining({ history: { orderBy: { createdAt: 'asc' }, select: { toStatus: true, createdAt: true } } }) }));
  });

  it('rejects invalid import ranges before creating a request', async () => {
    const customer = { id: '11111111-1111-4111-8111-111111111111', fullName: 'Ada O', phone: '+2348012345678', email: 'ada@example.com' };
    const db = { customerSession: { findUnique: vi.fn().mockResolvedValue({ customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }) }, importRequest: { create: vi.fn() } };
    const service = new CustomersService(db as unknown as PrismaService);
    await expect(service.createImport('Bearer valid', { preferredMake: 'Toyota', budgetMin: '9000000', budgetMax: '8000000' }, '127.0.0.1')).rejects.toThrow(BadRequestException);
    await expect(service.createImport('Bearer valid', { preferredMake: 'Toyota', yearMin: 2025, yearMax: 2020 }, '127.0.0.1')).rejects.toThrow(BadRequestException);
    expect(db.importRequest.create).not.toHaveBeenCalled();
  });

  it('creates an import enquiry using the verified account identity', async () => {
    const customer = { id: '11111111-1111-4111-8111-111111111111', fullName: 'Ada O', phone: '+2348012345678', email: 'ada@example.com' };
    const db = { customerSession: { findUnique: vi.fn().mockResolvedValue({ customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }) }, $queryRaw: vi.fn().mockResolvedValue([{ count: 1 }]), importRequest: { create: vi.fn().mockResolvedValue({ reference: 'IMP-1234567890ABCDEF', status: 'SUBMITTED' }) } };
    const service = new CustomersService(db as unknown as PrismaService);
    await expect(service.createImport('Bearer valid', { preferredMake: 'Toyota', preferredModel: 'Camry', budgetMax: '15000000' }, '127.0.0.1')).resolves.toMatchObject({ status: 'SUBMITTED' });
    expect(db.importRequest.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ customerId: customer.id, customerName: 'Ada O', phone: customer.phone, email: customer.email, preferredMake: 'Toyota', budgetMax: '15000000' }) }));
    await expect(service.createImport('Bearer valid', { preferredMake: 'Toyota', customerId: 'someone-else' }, '127.0.0.1')).rejects.toThrow(BadRequestException);
  });
  it('rejects missing and expired customer sessions', async () => {
    const db = { customerSession: { findUnique: vi.fn().mockResolvedValue({ revokedAt: null, expiresAt: new Date(0) }) } };
    const service = new CustomersService(db as unknown as PrismaService);
    await expect(service.dashboard(undefined)).rejects.toThrow(UnauthorizedException);
    await expect(service.dashboard('Bearer expired-token')).rejects.toThrow(UnauthorizedException);
  });

  it('queries only the verified customer ID and excludes staff notes', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const customer = { id, email: 'ada@example.com', fullName: 'Ada', phone: '+2348012345678' };
    const db = {
      customerSession: { findUnique: vi.fn().mockResolvedValue({ customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }) },
      sellRequest: { updateMany: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      importRequest: { updateMany: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      lead: { updateMany: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = new CustomersService(db as unknown as PrismaService);
    const result = await service.dashboard('Bearer opaque-token');
    for (const resource of [db.sellRequest, db.importRequest, db.lead]) {
      expect(resource.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { customerId: id } }));
    }
    expect(result.customer).toEqual(customer);
    expect(result.unavailable).toEqual({ selling: false, imports: false, enquiries: false });
    expect(db.sellRequest.updateMany).not.toHaveBeenCalled();
    expect(db.importRequest.updateMany).not.toHaveBeenCalled();
    expect(db.lead.updateMany).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain('internalNotes');
  });

  it('still loads the dashboard when one request source is unavailable', async () => {
    const customer = { id: '11111111-1111-4111-8111-111111111111', email: 'ada@example.com', fullName: 'Ada', phone: '+2348012345678' };
    const db = {
      customerSession: { findUnique: vi.fn().mockResolvedValue({ customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }) },
      sellRequest: { findMany: vi.fn().mockResolvedValue([{ reference: 'SELL-123' }]) },
      importRequest: { findMany: vi.fn().mockRejectedValue(new Error('Import query failed')) },
      lead: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const result = await new CustomersService(db as unknown as PrismaService).dashboard('Bearer valid');
    expect(result.selling).toEqual([{ reference: 'SELL-123' }]);
    expect(result.unavailable).toEqual({ selling: false, imports: true, enquiries: false });
  });

  it('does not return another customer’s selling request or staff history', async () => {
    const customer = { id: '11111111-1111-4111-8111-111111111111' };
    const db = { customerSession: { findUnique: vi.fn().mockResolvedValue({ customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }) }, sellRequest: { findFirst: vi.fn().mockResolvedValue(null) } };
    const service = new CustomersService(db as unknown as PrismaService);
    await expect(service.selling('Bearer valid', 'SELL-1234567890ABCDEF')).rejects.toThrow(NotFoundException);
    expect(db.sellRequest.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { customerId: customer.id, reference: 'SELL-1234567890ABCDEF' }, select: expect.objectContaining({ history: { where: { kind: 'STATUS' }, orderBy: { createdAt: 'asc' }, select: { toStatus: true, createdAt: true } } }) }));
  });
});

describe('customer account creation', () => {
  const original = { ...process.env };
  afterEach(() => { process.env = { ...original }; vi.unstubAllGlobals(); });

  it('sends a styled code by email and creates only a pending challenge', async () => {
    process.env.CUSTOMER_OTP_SECRET = 'a'.repeat(64);
    process.env.RESEND_API_KEY = 'test-key';
    process.env.ADMIN_MAIL_FROM = 'staff@example.com';
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetch);
    const db = { $queryRaw: vi.fn().mockResolvedValue([{ count: 1 }]), customerChallenge: { create: vi.fn().mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' }) }, customer: { upsert: vi.fn() } };
    const result = await new CustomersService(db as unknown as PrismaService).start({ email: 'ada@example.com', fullName: 'Ada Lovelace', phone: '+2348012345678' }, '127.0.0.1');
    expect(result).toMatchObject({ challengeId: '11111111-1111-4111-8111-111111111111', expiresInSeconds: 600 });
    expect(db.customer.upsert).not.toHaveBeenCalled();
    const sent = JSON.parse((fetch.mock.calls[0]?.[1] as RequestInit).body as string) as { html: string; text: string };
    expect(sent.html).toContain('Boss Dealer');
    expect(sent.text).toMatch(/\b\d{6}\b/);
  });

  it('refuses to issue a challenge when email delivery is unavailable', async () => {
    process.env.CUSTOMER_OTP_SECRET = 'a'.repeat(64);
    delete process.env.RESEND_API_KEY;
    const db = { customerChallenge: { create: vi.fn() } };
    await expect(new CustomersService(db as unknown as PrismaService).start({ email: 'ada@example.com', fullName: 'Ada Lovelace', phone: '+2348012345678' }, '127.0.0.1')).rejects.toThrow('not configured');
    expect(db.customerChallenge.create).not.toHaveBeenCalled();
  });
});

describe('customer account settings', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const customer = { id, email: 'ada@example.com', fullName: 'Ada', phone: '+2348012345678', sellingUpdates: true, importUpdates: true, enquiryUpdates: true, marketingEmails: false };
  function setup() {
    const db = {
      customerSession: { findUnique: vi.fn().mockResolvedValue({ id: 'session-id', customerId: id, customer, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) }), updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
      customer: { update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ ...customer, ...data })) },
    };
    return { service: new CustomersService(db as unknown as PrismaService), db };
  }
  it('updates only the current account profile and rejects email changes', async () => {
    const { service, db } = setup();
    await expect(service.profile('Bearer session', { fullName: 'Ada Lovelace', phone: '+2348099999999', email: 'other@example.com' })).rejects.toThrow(BadRequestException);
    const result = await service.profile('Bearer session', { fullName: 'Ada Lovelace', phone: '+2348099999999' });
    expect(db.customer.update).toHaveBeenCalledWith({ where: { id }, data: { fullName: 'Ada Lovelace', phone: '+2348099999999' } });
    expect(result).toMatchObject({ email: 'ada@example.com', fullName: 'Ada Lovelace' });
  });
  it('persists Boolean preferences and rejects unrecognized fields', async () => {
    const { service, db } = setup();
    await expect(service.notifications('Bearer session', { marketingEmails: 'yes' })).rejects.toThrow(BadRequestException);
    const result = await service.notifications('Bearer session', { marketingEmails: true, sellingUpdates: false });
    expect(db.customer.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id }, data: expect.objectContaining({ marketingEmails: true, sellingUpdates: false }) }));
    expect(result.notifications).toMatchObject({ marketingEmails: true, sellingUpdates: false });
  });
  it('revokes other sessions while keeping the current session active', async () => {
    const { service, db } = setup();
    await expect(service.logoutOthers('Bearer session')).resolves.toEqual({ revoked: 2 });
    expect(db.customerSession.updateMany).toHaveBeenCalledWith({ where: { customerId: id, id: { not: 'session-id' }, revokedAt: null, expiresAt: { gt: expect.any(Date) } }, data: { revokedAt: expect.any(Date) } });
  });
});
