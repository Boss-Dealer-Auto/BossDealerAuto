import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { SellRequestsService } from './sell-requests.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';
import type { CustomersService } from '../customers/customers.service.js';
import type { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';

const id = '11111111-1111-4111-8111-111111111111';
function setup(status = 'UNDER_REVIEW') {
  const tx = { sellRequest: { findUnique: vi.fn().mockResolvedValue({ id, status }), create: vi.fn().mockResolvedValue({ reference: 'SELL-123', status: 'SUBMITTED' }), updateMany: vi.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: vi.fn().mockResolvedValue({ id, status: 'OFFER_MADE' }) }, sellRequestActivity: { create: vi.fn().mockResolvedValue({ id }) }, auditLog: { create: vi.fn() } };
  const db = { ...tx, documentType: { findMany: vi.fn().mockResolvedValue([]) }, $queryRaw: vi.fn().mockResolvedValue([{ count: 1 }]), $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  const auth = { require: vi.fn().mockResolvedValue(id) };
  const customers = { session: vi.fn().mockResolvedValue({ customer: { id, email: 'ada@example.com' } }) };
  return { service: new SellRequestsService(db as unknown as PrismaService, auth as unknown as AdminAuthService, customers as unknown as CustomersService, { status: vi.fn(), submitted: vi.fn() } as unknown as CustomerUpdateMailService), tx, auth, db };
}

describe('seller review', () => {
  it('requires a positive offer amount before marking an offer made', async () => {
    const { service, tx } = setup();
    await expect(service.status('Bearer session', id, { status: 'OFFER_MADE', note: 'Offer sent' })).rejects.toThrow(BadRequestException);
    expect(tx.sellRequest.updateMany).not.toHaveBeenCalled();
  });
  it('checks manage permission and records offer and audit atomically', async () => {
    const { service, tx, auth } = setup();
    await service.status('Bearer session', id, { status: 'OFFER_MADE', note: 'Offer sent', offerPrice: '12500000.00' });
    expect(auth.require).toHaveBeenCalledWith('Bearer session', 'sell_requests.manage');
    expect(tx.sellRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'OFFER_MADE', offerPrice: '12500000.00' } }));
    expect(tx.sellRequestActivity.create).toHaveBeenCalledOnce();
    expect(tx.auditLog.create).toHaveBeenCalledOnce();
  });
  it('rejects invalid transitions and concurrent changes', async () => {
    const { service, tx } = setup();
    await expect(service.status('Bearer session', id, { status: 'COMPLETED', note: 'Too soon' })).rejects.toThrow(ConflictException);
    tx.sellRequest.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.status('Bearer session', id, { status: 'INSPECTION_REQUIRED', note: 'Inspection due' })).rejects.toThrow(ConflictException);
    expect(tx.sellRequestActivity.create).not.toHaveBeenCalled();
  });
  it('denies notes without manage permission', async () => {
    const { service, tx, auth } = setup();
    auth.require.mockRejectedValue(new ForbiddenException());
    await expect(service.note('Bearer session', id, { note: 'Internal note' })).rejects.toThrow(ForbiddenException);
    expect(tx.sellRequestActivity.create).not.toHaveBeenCalled();
  });
  it('ties seller submissions to a verified customer without echoing personal details', async () => {
    const { service, tx } = setup();
    const result = await service.submit({ sellerName: 'Ada', sellerPhone: '+2348012345678', make: 'Toyota', model: 'Corolla', year: 2020, isRegisteredOwner: true }, '127.0.0.1', 'Bearer customer');
    expect(tx.sellRequest.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ sellerName: 'Ada', customerId: id, sellerEmail: 'ada@example.com', isRegisteredOwner: true }), select: { reference: true, status: true, createdAt: true } }));
    expect(result).not.toHaveProperty('sellerPhone');
  });
  it('rejects fake ownership, internal fields, and repeated submissions at the rate limit', async () => {
    const { service, db, tx } = setup();
    const valid = { sellerName: 'Ada', sellerPhone: '+2348012345678', make: 'Toyota', model: 'Corolla', year: 2020, isRegisteredOwner: true };
    await expect(service.submit({ ...valid, status: 'COMPLETED' }, '127.0.0.1', 'Bearer customer')).rejects.toThrow(BadRequestException);
    await expect(service.submit({ ...valid, isRegisteredOwner: false }, '127.0.0.1', 'Bearer customer')).rejects.toThrow(BadRequestException);
    db.$queryRaw.mockResolvedValue([{ count: 11 }]);
    await expect(service.submit(valid, '127.0.0.1', 'Bearer customer')).rejects.toMatchObject({ status: 429 });
    expect(tx.sellRequest.create).not.toHaveBeenCalled();
  });
});
