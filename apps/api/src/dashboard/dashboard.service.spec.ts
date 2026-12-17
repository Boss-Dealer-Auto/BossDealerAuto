import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';

function setup(permissions = ['vehicles.read', 'leads.read', 'sell_requests.read', 'import_requests.read']) {
  const tx = {
    vehicle: { count: vi.fn().mockResolvedValue(12) },
    lead: { groupBy: vi.fn().mockResolvedValue([{ status: 'NEW', _count: { _all: 3 } }, { status: 'WON', _count: { _all: 8 } }]), findMany: vi.fn().mockResolvedValue([{ id: 'lead', fullName: 'Buyer', status: 'NEW', vehicle: null }]) },
    sellRequest: { count: vi.fn().mockResolvedValue(4) },
    importRequest: { count: vi.fn().mockResolvedValue(6) },
  };
  const db = { $transaction: vi.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)) };
  const auth = { session: vi.fn().mockResolvedValue({ adminUser: { roles: [{ role: { permissions: permissions.map(code => ({ permission: { code } })) } }] } }) };
  return { service: new DashboardService(db as unknown as PrismaService, auth as unknown as AdminAuthService), db, tx, auth };
}

describe('staff dashboard', () => {
  it('returns live totals, zero-filled lead queues, and a bounded open-lead list', async () => {
    const { service, db, tx } = setup();
    const result = await service.staff('Bearer session');
    expect(result.summary).toEqual({ availableVehicles: 12, newBuyerLeads: 3, openSellRequests: 4, activeImportRequests: 6 });
    expect(result.workQueue).toEqual({ newLeads: 3, contactedLeads: 0, negotiatingLeads: 0, openSellRequests: 4, activeImportRequests: 6 });
    expect(result.recentLeads[0]?.vehicle).toBeNull();
    expect(tx.vehicle.count).toHaveBeenCalledWith({ where: { status: 'AVAILABLE' } });
    expect(tx.sellRequest.count).toHaveBeenCalledWith({ where: { status: { notIn: ['REJECTED', 'COMPLETED'] } } });
    expect(tx.importRequest.count).toHaveBeenCalledWith({ where: { status: { not: 'DELIVERED' } } });
    expect(tx.lead.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: { in: ['NEW', 'CONTACTED', 'NEGOTIATING'] } }, take: 5, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }));
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'RepeatableRead' });
  });

  it('returns genuine zeros and an empty list when there are no records', async () => {
    const { service, tx } = setup();
    tx.vehicle.count.mockResolvedValue(0); tx.sellRequest.count.mockResolvedValue(0); tx.importRequest.count.mockResolvedValue(0);
    tx.lead.groupBy.mockResolvedValue([]); tx.lead.findMany.mockResolvedValue([]);
    const result = await service.staff('Bearer session');
    expect(Object.values(result.summary)).toEqual([0, 0, 0, 0]);
    expect(result.recentLeads).toEqual([]);
  });

  it.each(['vehicles.read', 'leads.read', 'sell_requests.read', 'import_requests.read'])('blocks access before reading any records when %s is missing', async missing => {
    const { service, db } = setup(['vehicles.read', 'leads.read', 'sell_requests.read', 'import_requests.read'].filter(code => code !== missing));
    await expect(service.staff('Bearer session')).rejects.toThrow(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an invalid session before database aggregation', async () => {
    const { service, db, auth } = setup();
    auth.session.mockRejectedValue(new UnauthorizedException());
    await expect(service.staff(undefined)).rejects.toThrow(UnauthorizedException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
