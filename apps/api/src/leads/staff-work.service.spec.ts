import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { StaffWorkService } from './staff-work.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';
const actor = '11111111-1111-4111-8111-111111111111';
const record = '22222222-2222-4222-8222-222222222222';
const timestamp = '2026-12-01T10:00:00.000Z';
function setup(permissions = ['leads.read']) {
  const db = {
    adminUser: { count: vi.fn().mockResolvedValue(1) },
    lead: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue({ id: record, status: 'NEW' }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    sellRequest: {
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    importRequest: { findMany: vi.fn().mockResolvedValue([]) },
    supportCase: { findMany: vi.fn().mockResolvedValue([]) },
    supportFollowUp: { findMany: vi.fn().mockResolvedValue([]) },
    leadFollowUp: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue({ id: record, leadId: record }),
      create: vi.fn().mockResolvedValue({ id: record }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    sellRequestActivity: { create: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation(async (callback: (value: unknown) => unknown) => callback(db));
  const auth = {
    require: vi.fn().mockResolvedValue(actor),
    session: vi.fn().mockResolvedValue({
      adminUserId: actor,
      adminUser: {
        roles: [{ role: { permissions: permissions.map((code) => ({ permission: { code } })) } }],
      },
    }),
  };
  return {
    db,
    auth,
    service: new StaffWorkService(
      db as unknown as PrismaService,
      auth as unknown as AdminAuthService,
    ),
  };
}
describe('Staff work permissions and concurrency', () => {
  it('scopes My Work to the authenticated staff member and permitted modules', async () => {
    const { service, db } = setup(['leads.read', 'import_requests.read']);
    await service.mine('Bearer session');
    expect(db.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ ownerId: actor }) }),
    );
    expect(db.leadFollowUp.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ownerId: actor, status: 'PENDING' } }),
    );
    expect(db.importRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ assignedToId: actor }) }),
    );
    expect(db.sellRequest.findMany).not.toHaveBeenCalled();
    expect(db.supportFollowUp.findMany).not.toHaveBeenCalled();
  });
  it('rejects assignment without manage permission before touching records', async () => {
    const { service, auth, db } = setup();
    auth.require.mockRejectedValue(new ForbiddenException());
    await expect(
      service.assignment('Bearer session', 'leads', record, {
        ownerId: actor,
        expectedUpdatedAt: timestamp,
        note: 'Handover',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('rejects inactive or ineligible owners', async () => {
    const { service, db } = setup();
    db.adminUser.count.mockResolvedValue(0);
    await expect(
      service.assignment('Bearer session', 'leads', record, {
        ownerId: actor,
        expectedUpdatedAt: timestamp,
        note: 'Handover',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(db.lead.updateMany).not.toHaveBeenCalled();
  });
  it.each(['leads', 'sell-requests'])(
    'prevents stale %s assignment and does not write audit history',
    async (kind) => {
      const { service, db } = setup();
      db.lead.updateMany.mockResolvedValue({ count: 0 });
      db.sellRequest.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.assignment('Bearer session', kind, record, {
          ownerId: actor,
          expectedUpdatedAt: timestamp,
          note: 'Handover',
        }),
      ).rejects.toThrow(ConflictException);
      expect(db.auditLog.create).not.toHaveBeenCalled();
    },
  );
  it.each(['2000-01-01T10:00:00Z', '2099-02-30T10:00:00Z', '2099-01-01T10:00'])(
    'rejects past or invalid schedule %s',
    async (dueAt) => {
      const { service, db } = setup();
      await expect(
        service.schedule('Bearer session', record, {
          ownerId: actor,
          title: 'Call customer',
          dueAt,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(db.leadFollowUp.create).not.toHaveBeenCalled();
    },
  );
  it('saves a zoned schedule and its audit entry in one transaction', async () => {
    const { service, db } = setup();
    await service.schedule('Bearer session', record, {
      ownerId: actor,
      title: 'Call customer',
      dueAt: '2099-01-01T10:00:00+01:00',
    });
    expect(db.leadFollowUp.create).toHaveBeenCalledWith({
      data: {
        leadId: record,
        ownerId: actor,
        title: 'Call customer',
        dueAt: new Date('2099-01-01T09:00:00Z'),
      },
    });
    expect(db.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ entityId: record, action: 'lead.followup.scheduled' }),
      }),
    );
  });
  it('requires reopening a closed lead before scheduling', async () => {
    const { service, db } = setup();
    db.lead.findUnique.mockResolvedValue({ id: record, status: 'WON' });
    await expect(
      service.schedule('Bearer session', record, {
        ownerId: actor,
        title: 'Call customer',
        dueAt: '2099-01-01T10:00:00Z',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(db.leadFollowUp.create).not.toHaveBeenCalled();
  });
  it('protects completed and concurrently updated follow-ups', async () => {
    const { service, db } = setup();
    db.leadFollowUp.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.updateFollowUp('Bearer session', record, {
        expectedUpdatedAt: timestamp,
        note: 'Called',
        status: 'COMPLETED',
      }),
    ).rejects.toThrow(ConflictException);
    expect(db.leadFollowUp.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: record, updatedAt: new Date(timestamp), status: 'PENDING' },
      }),
    );
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});
