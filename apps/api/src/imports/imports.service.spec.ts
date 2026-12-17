import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ImportsService } from './imports.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';
import type { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';

const id = '11111111-1111-4111-8111-111111111111';
function setup(status = 'SUBMITTED') {
  const tx = {
    importRequest: { findUnique: vi.fn().mockResolvedValue({ status, assignedToId: null }), updateMany: vi.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: vi.fn().mockResolvedValue({ id, status: 'UNDER_REVIEW' }) },
    importStatusHistory: { create: vi.fn() }, importAssignment: { create: vi.fn() }, adminUser: { findFirst: vi.fn().mockResolvedValue({ id }) }, auditLog: { create: vi.fn() },
  };
  const db = { ...tx, $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  const auth = { require: vi.fn().mockResolvedValue(id) };
  return { service: new ImportsService(db as unknown as PrismaService, auth as unknown as AdminAuthService, { status: vi.fn(), submitted: vi.fn() } as unknown as CustomerUpdateMailService), tx, auth, db };
}

describe('import operations', () => {
  it('checks manage permission and records each status change with its actor', async () => {
    const { service, tx, auth } = setup();
    await service.status('Bearer session', id, { status: 'UNDER_REVIEW', note: 'Review started' });
    expect(auth.require).toHaveBeenCalledWith('Bearer session', 'import_requests.manage');
    expect(tx.importStatusHistory.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', changedById: id }) });
    expect(tx.auditLog.create).toHaveBeenCalledOnce();
  });
  it('rejects skipped stages and invalid bodies without writing history', async () => {
    const { service, tx } = setup();
    await expect(service.status('Bearer session', id, { status: 'SHIPPING' })).rejects.toThrow(ConflictException);
    await expect(service.status('Bearer session', id, { status: 'UNDER_REVIEW', extra: true })).rejects.toThrow(BadRequestException);
    expect(tx.importStatusHistory.create).not.toHaveBeenCalled();
  });
  it('rejects a concurrent update instead of adding incorrect history', async () => {
    const { service, tx } = setup();
    tx.importRequest.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.status('Bearer session', id, { status: 'UNDER_REVIEW' })).rejects.toThrow(ConflictException);
    expect(tx.importStatusHistory.create).not.toHaveBeenCalled();
  });
  it('returns not found for unknown requests', async () => {
    const { service, tx } = setup();
    tx.importRequest.findUnique.mockResolvedValue(null);
    await expect(service.status('Bearer session', id, { status: 'UNDER_REVIEW' })).rejects.toThrow(NotFoundException);
  });
  it('assigns an eligible active staff member and records handover and audit together', async () => {
    const { service, tx, db, auth } = setup();
    await service.assign('Bearer session', id, { staffId: id, note: 'Initial assignment', expectedOwnerId: null });
    expect(auth.require).toHaveBeenCalledWith('Bearer session', 'import_requests.manage');
    expect(tx.adminUser.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ isActive: true }) }));
    expect(tx.importAssignment.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromUserId: null, toUserId: id, assignedById: id }) });
    expect(tx.auditLog.create).toHaveBeenCalledOnce();
  });
  it('rejects suspended or ineligible owners and stale reassignment', async () => {
    const { service, tx, db } = setup();
    db.adminUser.findFirst.mockResolvedValueOnce(null);
    await expect(service.assign('Bearer session', id, { staffId: id, note: 'Initial assignment' })).rejects.toThrow(BadRequestException);
    await expect(service.assign('Bearer session', id, { staffId: id, note: 'Initial assignment', expectedOwnerId: id })).rejects.toThrow(ConflictException);
    expect(tx.importAssignment.create).not.toHaveBeenCalled();
  });
});
