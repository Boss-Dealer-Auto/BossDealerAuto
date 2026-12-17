import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ReportsService } from './reports.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';

function setup() {
  const vehicle = { groupBy: vi.fn().mockResolvedValue([{ status: 'AVAILABLE', _count: { _all: 3 } }]) };
  const lead = { groupBy: vi.fn().mockResolvedValue([]) };
  const importRequest = { groupBy: vi.fn().mockResolvedValue([]) };
  const db = { vehicle, lead, importRequest, $queryRaw: vi.fn().mockResolvedValue([{ day: new Date('2026-11-01T00:00:00Z'), count: 2 }]) };
  const auth = { superAdmin: vi.fn().mockResolvedValue('admin-id') };
  return { service: new ReportsService(db as unknown as PrismaService, auth as unknown as AdminAuthService), db, auth };
}

describe('aggregate reports', () => {
  it('returns separate all-time status counts and daily creation counts', async () => {
    const { service, db, auth } = setup();
    const result = await service.section('Bearer session', 'inventory', { from: '2026-11-01', to: '2026-11-02' });
    expect(auth.superAdmin).toHaveBeenCalledWith('Bearer session');
    expect(result.current).toMatchObject({ total: 3, counts: { AVAILABLE: 3, DRAFT: 0 } });
    expect(result.createdInPeriod.daily).toEqual([{ date: '2026-11-01', created: 2 }, { date: '2026-11-02', created: 0 }]);
    expect(db.vehicle.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { createdAt: expect.objectContaining({ gte: new Date('2026-11-01T00:00:00Z'), lt: new Date('2026-11-03T00:00:00Z') }) } }));
  });
  it('rejects impossible and excessive ranges before querying', async () => {
    const { service, db } = setup();
    const invalid: Record<string, string>[] = [{ to: 'bad-date' }, { from: '2026-02-30', to: '2026-03-01' }, { from: '2025-01-01', to: '2026-11-30' }, { from: '2026-11-30', to: '2026-11-01' }, { from: '2026-11-01', to: '2026-11-02', ownerId: 'other' }];
    for (const query of invalid) {
      await expect(service.section('Bearer session', 'inventory', query)).rejects.toThrow(BadRequestException);
    }
    expect(db.vehicle.groupBy).not.toHaveBeenCalled();
  });
  it('rejects access without Super Admin session', async () => {
    const { service, db, auth } = setup();
    auth.superAdmin.mockRejectedValue(new ForbiddenException());
    await expect(service.overview('Bearer session', { from: '2026-11-01', to: '2026-11-30' })).rejects.toThrow(ForbiddenException);
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
  it('exports aggregate CSV only and rejects unknown sections', async () => {
    const { service } = setup();
    const result = await service.csv('Bearer session', 'inventory', { from: '2026-11-01', to: '2026-11-02' });
    expect(result.filename).toBe('inventory-2026-11-01-to-2026-11-02.csv');
    expect(result.data).toBe('date,created_count\r\n2026-11-01,2\r\n2026-11-02,0\r\n');
    await expect(service.csv('Bearer session', 'customers', {})).rejects.toThrow(BadRequestException);
  });
});
