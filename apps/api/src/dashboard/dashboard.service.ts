import { ForbiddenException, Injectable } from '@nestjs/common';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LeadStatus } from '../generated/prisma/enums.js';

const permissions = ['vehicles.read', 'leads.read', 'sell_requests.read', 'import_requests.read'];
type StatusCount = { status: string; _count: { _all: number } };
const countStatuses = (rows: StatusCount[], statuses: string[]) => rows.filter(row => statuses.includes(row.status)).reduce((sum, row) => sum + row._count._all, 0);

@Injectable()
export class DashboardService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService) {}

  async content(header: string | undefined) {
    await this.auth.require(header, 'blog.read');
    const result = await this.db.$transaction(async tx => {
      const [counts, recentPosts] = await Promise.all([
        tx.blogPost.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.blogPost.findMany({ take: 5, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], select: {
          id: true, title: true, slug: true, status: true, updatedAt: true, publishedAt: true,
          category: { select: { id: true, name: true } }, author: { select: { fullName: true } },
        } }),
      ]);
      return { summary: { total: counts.reduce((sum, row) => sum + row._count._all, 0), draft: countStatuses(counts, ['DRAFT']), published: countStatuses(counts, ['PUBLISHED']), archived: countStatuses(counts, ['ARCHIVED']) }, recentPosts };
    }, { isolationLevel: 'RepeatableRead' });
    return { generatedAt: new Date().toISOString(), ...result };
  }

  async superAdmin(header: string | undefined) {
    await this.auth.superAdmin(header);
    const now = new Date();
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const start = new Date(end.getTime() - 30 * 86_400_000);
    const result = await this.db.$transaction(async tx => {
      const [availableVehicles, leads, sellers, imports, activeStaff, totalStaff, pendingInvitations, trendRows] = await Promise.all([
        tx.vehicle.count({ where: { status: 'AVAILABLE' } }),
        tx.lead.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.sellRequest.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.importRequest.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.adminUser.count({ where: { isActive: true } }), tx.adminUser.count(),
        tx.adminInvitation.count({ where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } } }),
        tx.$queryRaw<{ date: string; source: string; count: number }[]>`
          SELECT to_char(created_at, 'YYYY-MM-DD') AS date, source, COUNT(*)::int AS count
          FROM (
            SELECT created_at, 'leads' AS source FROM leads WHERE created_at >= ${start} AND created_at < ${end}
            UNION ALL SELECT created_at, 'sellRequests' AS source FROM sell_requests WHERE created_at >= ${start} AND created_at < ${end}
            UNION ALL SELECT created_at, 'importRequests' AS source FROM import_requests WHERE created_at >= ${start} AND created_at < ${end}
          ) activity GROUP BY 1, 2 ORDER BY 1, 2
        `,
      ]);
      const newLeads = countStatuses(leads, ['NEW']);
      const sellerReview = countStatuses(sellers, ['SUBMITTED', 'UNDER_REVIEW']);
      const importReview = countStatuses(imports, ['SUBMITTED', 'UNDER_REVIEW']);
      const dailyCounts = new Map(trendRows.map(row => [`${row.date}:${row.source}`, Number(row.count)]));
      return {
        summary: {
          availableVehicles, newBuyerLeads: newLeads,
          sellRequestsReceived: sellers.reduce((sum, row) => sum + row._count._all, 0),
          activeImportRequests: countStatuses(imports, ['SUBMITTED', 'UNDER_REVIEW', 'SOURCING', 'VEHICLE_FOUND', 'CUSTOMER_APPROVAL', 'PAYMENT_PURCHASE', 'SHIPPING', 'CLEARING', 'READY_FOR_COLLECTION']),
          requestsNeedingReview: sellerReview + importReview,
          openBuyerEnquiries: countStatuses(leads, ['NEW', 'CONTACTED', 'NEGOTIATING']),
        },
        pipeline: {
          new: newLeads + countStatuses(sellers, ['SUBMITTED']) + countStatuses(imports, ['SUBMITTED']),
          underReview: countStatuses(leads, ['CONTACTED']) + countStatuses(sellers, ['UNDER_REVIEW']) + countStatuses(imports, ['UNDER_REVIEW']),
          inProgress: countStatuses(leads, ['NEGOTIATING']) + countStatuses(sellers, ['INSPECTION_REQUIRED', 'OFFER_MADE', 'ACCEPTED']) + countStatuses(imports, ['SOURCING', 'VEHICLE_FOUND', 'CUSTOMER_APPROVAL', 'PAYMENT_PURCHASE', 'SHIPPING', 'CLEARING', 'READY_FOR_COLLECTION']),
          completed: countStatuses(leads, ['WON']) + countStatuses(sellers, ['COMPLETED']) + countStatuses(imports, ['DELIVERED']),
          closed: countStatuses(leads, ['LOST']) + countStatuses(sellers, ['REJECTED']),
        },
        attention: { newBuyerLeads: newLeads, sellerRequestsToReview: sellerReview, importRequestsToReview: importReview },
        team: { activeStaff, totalStaff, pendingInvitations },
        activity: {
          from: start.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10), timezone: 'UTC',
          daily: Array.from({ length: 30 }, (_, index) => {
            const date = new Date(start.getTime() + index * 86_400_000).toISOString().slice(0, 10);
            return { date, leads: dailyCounts.get(`${date}:leads`) ?? 0, sellRequests: dailyCounts.get(`${date}:sellRequests`) ?? 0, importRequests: dailyCounts.get(`${date}:importRequests`) ?? 0 };
          }),
        },
      };
    }, { isolationLevel: 'RepeatableRead' });
    return { generatedAt: now.toISOString(), ...result };
  }

  async staff(header: string | undefined) {
    const session = await this.auth.session(header);
    const granted = new Set(session.adminUser.roles.flatMap(entry => entry.role.permissions.map(item => item.permission.code)));
    if (!permissions.every(permission => granted.has(permission))) throw new ForbiddenException('Sales dashboard requires inventory, leads, seller requests and import read access');

    // A consistent snapshot keeps cards and work-queue counts aligned during status changes.
    const result = await this.db.$transaction(async tx => {
      const [availableVehicles, leads, openSellRequests, activeImportRequests, recentLeads] = await Promise.all([
        tx.vehicle.count({ where: { status: 'AVAILABLE' } }),
        tx.lead.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.sellRequest.count({ where: { status: { notIn: ['REJECTED', 'COMPLETED'] } } }),
        tx.importRequest.count({ where: { status: { not: 'DELIVERED' } } }),
        tx.lead.findMany({
          where: { status: { in: ['NEW', 'CONTACTED', 'NEGOTIATING'] } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 5,
          select: { id: true, fullName: true, status: true, createdAt: true, vehicle: { select: { id: true, year: true, make: true, model: true } } },
        }),
      ]);
      const leadCounts = Object.fromEntries(Object.values(LeadStatus).map(status => [status, leads.find(row => row.status === status)?._count._all ?? 0]));
      return {
        summary: { availableVehicles, newBuyerLeads: leadCounts.NEW ?? 0, openSellRequests, activeImportRequests },
        workQueue: { newLeads: leadCounts.NEW ?? 0, contactedLeads: leadCounts.CONTACTED ?? 0, negotiatingLeads: leadCounts.NEGOTIATING ?? 0, openSellRequests, activeImportRequests },
        recentLeads,
      };
    }, { isolationLevel: 'RepeatableRead' });
    return { generatedAt: new Date().toISOString(), ...result };
  }
}
