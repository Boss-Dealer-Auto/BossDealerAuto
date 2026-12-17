import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';

const rows = (values: Record<string, number>) => Object.entries(values).map(([status, count]) => ({ status, _count: { _all: count } }));
function setup() {
  const tx = {
    vehicle: { count: vi.fn().mockResolvedValue(12) },
    lead: { groupBy: vi.fn().mockResolvedValue(rows({ NEW: 2, CONTACTED: 3, NEGOTIATING: 4, WON: 5, LOST: 6 })) },
    sellRequest: { groupBy: vi.fn().mockResolvedValue(rows({ SUBMITTED: 7, UNDER_REVIEW: 8, INSPECTION_REQUIRED: 9, OFFER_MADE: 10, ACCEPTED: 11, REJECTED: 12, COMPLETED: 13 })) },
    importRequest: { groupBy: vi.fn().mockResolvedValue(rows({ SUBMITTED: 14, UNDER_REVIEW: 15, SOURCING: 16, DELIVERED: 17 })) },
    adminUser: { count: vi.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(5) },
    adminInvitation: { count: vi.fn().mockResolvedValue(2) },
    blogPost: { groupBy: vi.fn().mockResolvedValue(rows({ DRAFT: 3, PUBLISHED: 4 })), findMany: vi.fn().mockResolvedValue([{ id: 'post', title: 'Guide', category: null, author: null }]) },
    $queryRaw: vi.fn().mockResolvedValue([{ date: '2026-12-16', source: 'leads', count: 2 }]),
  };
  const db = { $transaction: vi.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)) };
  const auth = { superAdmin: vi.fn().mockResolvedValue('admin'), require: vi.fn().mockResolvedValue('content') };
  return { service: new DashboardService(db as unknown as PrismaService, auth as unknown as AdminAuthService), tx, db, auth };
}

afterEach(() => vi.useRealTimers());

describe('role dashboards', () => {
  it('limits content data to article totals and a bounded recent-post list', async () => {
    const { service, auth, tx } = setup();
    const result = await service.content('Bearer content');
    expect(auth.require).toHaveBeenCalledWith('Bearer content', 'blog.read');
    expect(result.summary).toEqual({ total: 7, draft: 3, published: 4, archived: 0 });
    expect(result.recentPosts[0]?.author).toBeNull();
    expect(tx.blogPost.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 5, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }] }));
    expect(tx.vehicle.count).not.toHaveBeenCalled();
    expect(tx.lead.groupBy).not.toHaveBeenCalled();
    expect(tx.adminUser.count).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('returns zeros and empty articles for an empty content workspace', async () => {
    const { service, tx } = setup();
    tx.blogPost.groupBy.mockResolvedValue([]); tx.blogPost.findMany.mockResolvedValue([]);
    const result = await service.content('Bearer content');
    expect(result.summary).toEqual({ total: 0, draft: 0, published: 0, archived: 0 });
    expect(result.recentPosts).toEqual([]);
  });

  it('blocks content queries without blog.read', async () => {
    const { service, auth, db } = setup();
    auth.require.mockRejectedValue(new ForbiddenException());
    await expect(service.content('Bearer sales')).rejects.toThrow(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('blocks the executive endpoint for a non-Super Admin', async () => {
    const { service, auth, db } = setup();
    auth.superAdmin.mockRejectedValue(new ForbiddenException());
    await expect(service.superAdmin('Bearer content')).rejects.toThrow(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('aggregates every current status into mutually exclusive pipeline stages', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-16T12:00:00.000Z'));
    const { service, auth, tx } = setup();
    const result = await service.superAdmin('Bearer super');
    expect(auth.superAdmin).toHaveBeenCalledWith('Bearer super');
    expect(result.summary).toEqual({ availableVehicles: 12, newBuyerLeads: 2, sellRequestsReceived: 70, activeImportRequests: 45, requestsNeedingReview: 44, openBuyerEnquiries: 9 });
    expect(result.pipeline).toEqual({ new: 23, underReview: 26, inProgress: 50, completed: 35, closed: 18 });
    expect(Object.values(result.pipeline).reduce((a, b) => a + b, 0)).toBe(152);
    expect(result.attention).toEqual({ newBuyerLeads: 2, sellerRequestsToReview: 15, importRequestsToReview: 29 });
    expect(result.team).toEqual({ activeStaff: 3, totalStaff: 5, pendingInvitations: 2 });
    expect(tx.adminInvitation.count).toHaveBeenCalledWith({ where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } } });
    expect(result.activity).toMatchObject({ from: '2026-11-17', to: '2026-12-16', timezone: 'UTC' });
    expect(result.activity.daily).toHaveLength(30);
    expect(result.activity.daily[0]).toEqual({ date: '2026-11-17', leads: 0, sellRequests: 0, importRequests: 0 });
    expect(result.activity.daily[29]).toEqual({ date: '2026-12-16', leads: 2, sellRequests: 0, importRequests: 0 });
    const queryParameters = tx.$queryRaw.mock.calls[0]!.slice(1) as unknown[];
    expect(queryParameters).toContainEqual(new Date('2026-11-17T00:00:00Z'));
    expect(queryParameters).toContainEqual(new Date('2026-12-17T00:00:00Z'));
  });

  it('propagates database errors instead of returning false zero counts', async () => {
    const { service, tx } = setup();
    tx.$queryRaw.mockRejectedValue(new Error('Database unavailable'));
    await expect(service.superAdmin('Bearer super')).rejects.toThrow('Database unavailable');
  });
});
