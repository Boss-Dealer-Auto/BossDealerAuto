import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { SupportService } from './support.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';

const customerId = '11111111-1111-4111-8111-111111111111';
const recordId = '22222222-2222-4222-8222-222222222222';
const ownerId = '33333333-3333-4333-8333-333333333333';
const timestamp = new Date('2026-12-16T08:00:00.000Z');
function setup() {
  const db = {
    customer: { count: vi.fn().mockResolvedValue(1), findUnique: vi.fn().mockResolvedValue({ id: customerId }), findMany: vi.fn().mockResolvedValue([]) },
    adminUser: { count: vi.fn().mockResolvedValue(1) },
    lead: { count: vi.fn().mockResolvedValue(1) }, importRequest: { count: vi.fn().mockResolvedValue(1) },
    supportCase: { count: vi.fn().mockResolvedValue(0), groupBy: vi.fn().mockResolvedValue([]), findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ id: recordId, customerId, status: 'OPEN', priority: 'NORMAL', ownerId, updatedAt: timestamp, resolvedAt: null }), create: vi.fn().mockResolvedValue({ id: recordId }), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    supportFollowUp: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({ id: recordId }), findUnique: vi.fn().mockResolvedValue({ id: recordId, customerId, status: 'PENDING', ownerId, updatedAt: timestamp, dueAt: timestamp }), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    auditLog: { create: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  const auth = { require: vi.fn().mockResolvedValue(ownerId) };
  return { service: new SupportService(db as unknown as PrismaService, auth as unknown as AdminAuthService), db, auth };
}
afterEach(() => vi.useRealTimers());

describe('customer support access and validation', () => {
  it('blocks customer data before querying the database without support.read', async () => {
    const { service, auth, db } = setup(); auth.require.mockRejectedValue(new ForbiddenException());
    await expect(service.customers('Bearer content', {})).rejects.toThrow(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled(); expect(db.customer.findMany).not.toHaveBeenCalled();
  });
  it('blocks writes without support.manage', async () => {
    const { service, auth, db } = setup(); auth.require.mockRejectedValue(new ForbiddenException());
    await expect(service.createCase('Bearer viewer', {})).rejects.toThrow(ForbiddenException);
    expect(auth.require).toHaveBeenCalledWith('Bearer viewer', 'support.manage');
    expect(db.customer.count).not.toHaveBeenCalled();
  });
  it.each<Record<string, string>>([{ page: '0' }, { pageSize: '101' }, { status: 'OPEN' }, { page: '1.5' }])('rejects invalid directory filters %o', async query => {
    const { service, db } = setup();
    await expect(service.customers('Bearer staff', query)).rejects.toThrow(BadRequestException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('searches account contact fields and returns real empty results', async () => {
    const { service, db } = setup(); db.customer.count.mockResolvedValue(0);
    const result = await service.customers('Bearer staff', { search: 'Ada', page: '2' });
    expect(result).toMatchObject({ items: [], total: 0, page: 2, pageSize: 20 });
    expect(db.customer.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20, where: { OR: expect.arrayContaining([{ email: { contains: 'Ada', mode: 'insensitive' } }]) } }));
  });
});

describe('cases and after-sales', () => {
  const input = { customerId, subject: 'Vehicle question', description: 'Customer needs assistance' };
  it('creates a case and its initial internal audit entry atomically', async () => {
    const { service, db } = setup();
    await service.createCase('Bearer staff', input);
    expect(db.supportCase.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ customerId, subject: input.subject, category: 'GENERAL', ownerId }) }));
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'support.case.created', entityId: recordId }) }));
  });
  it('requires a completed purchase for an after-sales case', async () => {
    const { service, db } = setup();
    await expect(service.createCase('Bearer staff', { ...input, category: 'WARRANTY' })).rejects.toThrow('After-sales cases require');
    expect(db.supportCase.create).not.toHaveBeenCalled();
  });
  it('rejects a sale belonging to another customer or not won', async () => {
    const { service, db } = setup(); db.lead.count.mockResolvedValue(0);
    await expect(service.createCase('Bearer staff', { ...input, category: 'SERVICE', leadId: recordId })).rejects.toThrow('Sale must be a won enquiry');
    expect(db.lead.count).toHaveBeenCalledWith({ where: { id: recordId, customerId, status: 'WON' } });
    expect(db.supportCase.create).not.toHaveBeenCalled();
  });
  it('requires a delivered import linked to the same customer', async () => {
    const { service, db } = setup(); db.importRequest.count.mockResolvedValue(0);
    await expect(service.createCase('Bearer staff', { ...input, category: 'HANDOVER', importRequestId: recordId })).rejects.toThrow('Import must be delivered');
    expect(db.importRequest.count).toHaveBeenCalledWith({ where: { id: recordId, customerId, status: 'DELIVERED' } });
  });
  it('rejects an ineligible case owner', async () => {
    const { service, db } = setup(); db.adminUser.count.mockResolvedValue(0);
    await expect(service.createCase('Bearer staff', input)).rejects.toThrow('Owner must be active staff');
    expect(db.supportCase.create).not.toHaveBeenCalled();
  });
  it('does not overwrite a concurrently updated case or log a false success', async () => {
    const { service, db } = setup(); db.supportCase.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.updateCase('Bearer staff', recordId, { expectedUpdatedAt: timestamp.toISOString(), status: 'RESOLVED', note: 'Resolved on call' })).rejects.toThrow(ConflictException);
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
  it('records resolution and requires a note for updates', async () => {
    const { service, db } = setup();
    await expect(service.updateCase('Bearer staff', recordId, { expectedUpdatedAt: timestamp.toISOString(), status: 'RESOLVED' })).rejects.toThrow(BadRequestException);
    await service.updateCase('Bearer staff', recordId, { expectedUpdatedAt: timestamp.toISOString(), status: 'RESOLVED', note: 'Resolved on call' });
    expect(db.supportCase.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: recordId, updatedAt: timestamp }, data: expect.objectContaining({ status: 'RESOLVED', resolvedAt: expect.any(Date) }) }));
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ newValues: expect.objectContaining({ note: 'Resolved on call' }) }) }));
  });
});

describe('follow-up scheduling', () => {
  it('rejects linking a task to another customer case', async () => {
    const { service, db } = setup();
    await expect(service.createFollowUp('Bearer staff', { customerId, caseId: recordId, title: 'Call back', dueAt: '2026-12-18T10:00:00Z' })).rejects.toThrow('Case must belong');
    expect(db.supportFollowUp.create).not.toHaveBeenCalled();
  });
  it('requires a timezone for scheduled dates', async () => {
    const { service } = setup();
    await expect(service.createFollowUp('Bearer staff', { customerId, title: 'Call back', dueAt: '2026-12-18T10:00' })).rejects.toThrow(BadRequestException);
  });
  it('schedules an independent customer task with timezone preserved', async () => {
    const { service, db } = setup();
    await service.createFollowUp('Bearer staff', { customerId, title: 'Call back', dueAt: '2026-12-18T10:00:00+01:00' });
    expect(db.supportFollowUp.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ customerId, dueAt: new Date('2026-12-18T09:00:00Z') }) }));
    expect(db.auditLog.create).toHaveBeenCalled();
  });
  it('sets completion time and audit note', async () => {
    const { service, db } = setup();
    await service.updateFollowUp('Bearer staff', recordId, { expectedUpdatedAt: timestamp.toISOString(), status: 'COMPLETED', note: 'Customer contacted' });
    expect(db.supportFollowUp.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'COMPLETED', completedAt: expect.any(Date) }) }));
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ entityType: 'SupportFollowUp', newValues: expect.objectContaining({ note: 'Customer contacted' }) }) }));
  });
  it('protects follow-up edits from stale versions', async () => {
    const { service, db } = setup(); db.supportFollowUp.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.updateFollowUp('Bearer staff', recordId, { expectedUpdatedAt: timestamp.toISOString(), status: 'COMPLETED', note: 'Done' })).rejects.toThrow(ConflictException);
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
  it('uses Lagos midnight for today, and current time for overdue', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-16T23:30:00Z'));
    const { service, db } = setup();
    await service.summary('Bearer staff');
    expect(db.supportFollowUp.count).toHaveBeenCalledWith({ where: { status: 'PENDING', dueAt: { gte: new Date('2026-12-16T23:00:00Z'), lt: new Date('2026-12-17T23:00:00Z') } } });
    expect(db.supportFollowUp.count).toHaveBeenCalledWith({ where: { status: 'PENDING', dueAt: { lt: new Date('2026-12-16T23:30:00Z') } } });
  });
});
