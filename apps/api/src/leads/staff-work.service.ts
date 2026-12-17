import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
const ownerSelect = { id: true, fullName: true } as const;
function id(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
    throw new BadRequestException('Invalid ID');
  return value;
}
function body(input: unknown, keys: string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new BadRequestException('Expected an object');
  const data = input as Record<string, unknown>;
  if (Object.keys(data).some((key) => !keys.includes(key)))
    throw new BadRequestException('Unknown field');
  return data;
}
function text(value: unknown, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new BadRequestException('Invalid text');
  return value.trim();
}
function version(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value)))
    throw new BadRequestException('Invalid version');
  return new Date(value);
}
function due(value: unknown) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  )
    throw new BadRequestException('Use a date with timezone');
  const date = version(value);
  if (
    new Date(value.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) !== value.slice(0, 10) ||
    date <= new Date()
  )
    throw new BadRequestException('Choose a future date and time');
  return date;
}
@Injectable()
export class StaffWorkService {
  constructor(
    private readonly db: PrismaService,
    private readonly auth: AdminAuthService,
  ) {}
  private permission(kind: string) {
    if (!['leads', 'sell-requests'].includes(kind))
      throw new BadRequestException('Invalid work type');
    return kind === 'leads' ? 'leads' : 'sell_requests';
  }
  private async eligible(value: unknown, permission: string) {
    const ownerId = id(value);
    if (
      !(await this.db.adminUser.count({
        where: {
          id: ownerId,
          isActive: true,
          roles: {
            some: { role: { permissions: { some: { permission: { code: permission } } } } },
          },
        },
      }))
    )
      throw new BadRequestException('Choose active staff with access to manage this work');
    return ownerId;
  }
  async owners(header: string, kind: string) {
    const permission = this.permission(kind);
    await this.auth.require(header, permission + '.read');
    return this.db.adminUser.findMany({
      where: {
        isActive: true,
        roles: {
          some: {
            role: { permissions: { some: { permission: { code: permission + '.manage' } } } },
          },
        },
      },
      select: ownerSelect,
      orderBy: { fullName: 'asc' },
    });
  }
  async assignment(header: string, kind: string, recordId: string, input: unknown) {
    const permission = this.permission(kind),
      actorId = await this.auth.require(header, permission + '.manage');
    id(recordId);
    const data = body(input, ['ownerId', 'expectedUpdatedAt', 'note']),
      ownerId =
        data.ownerId === null ? null : await this.eligible(data.ownerId, permission + '.manage');
    const updatedAt = version(data.expectedUpdatedAt),
      note = text(data.note, 2000);
    return this.db.$transaction(async (tx) => {
      const result =
        kind === 'leads'
          ? await tx.lead.updateMany({
              where: { id: recordId, updatedAt },
              data: { ownerId, updatedAt: new Date() },
            })
          : await tx.sellRequest.updateMany({
              where: { id: recordId, updatedAt },
              data: { ownerId, updatedAt: new Date() },
            });
      if (!result.count) throw new ConflictException('Record changed. Reload before assigning.');
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: kind === 'leads' ? 'Lead' : 'SellRequest',
          entityId: recordId,
          action: 'work.assignment',
          newValues: { ownerId, note },
        },
      });
      if (kind === 'sell-requests')
        await tx.sellRequestActivity.create({
          data: { sellRequestId: recordId, actorId, kind: 'ASSIGNMENT', note },
        });
      return { saved: true };
    });
  }
  async followUps(header: string, leadId: string) {
    await this.auth.require(header, 'leads.read');
    id(leadId);
    return this.db.leadFollowUp.findMany({
      where: { leadId },
      include: { owner: { select: ownerSelect } },
      orderBy: [{ status: 'desc' }, { dueAt: 'asc' }],
    });
  }
  async schedule(header: string, leadId: string, input: unknown) {
    const actorId = await this.auth.require(header, 'leads.manage');
    id(leadId);
    const data = body(input, ['ownerId', 'title', 'dueAt']),
      ownerId = await this.eligible(data.ownerId, 'leads.manage'),
      title = text(data.title, 240),
      dueAt = due(data.dueAt);
    return this.db.$transaction(async (tx) => {
      const lead = await tx.lead.findUnique({ where: { id: leadId } });
      if (!lead) throw new NotFoundException('Lead not found');
      if (['WON', 'LOST'].includes(lead.status))
        throw new BadRequestException('Reopen the lead before scheduling a follow-up');
      const result = await tx.leadFollowUp.create({ data: { leadId, ownerId, title, dueAt } });
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'Lead',
          entityId: leadId,
          action: 'lead.followup.scheduled',
          newValues: { followUpId: result.id, note: title, dueAt: dueAt.toISOString(), ownerId },
        },
      });
      return result;
    });
  }
  async updateFollowUp(header: string, followId: string, input: unknown) {
    const actorId = await this.auth.require(header, 'leads.manage');
    id(followId);
    const data = body(input, ['expectedUpdatedAt', 'status', 'dueAt', 'ownerId', 'note']),
      expected = version(data.expectedUpdatedAt),
      note = text(data.note, 2000);
    const status = data.status;
    if (status !== undefined && !['COMPLETED', 'CANCELLED'].includes(status as string))
      throw new BadRequestException('Invalid status');
    if (status === undefined && data.dueAt === undefined && data.ownerId === undefined)
      throw new BadRequestException('No changes provided');
    const dueAt = data.dueAt === undefined ? undefined : due(data.dueAt),
      ownerId =
        data.ownerId === undefined ? undefined : await this.eligible(data.ownerId, 'leads.manage');
    return this.db.$transaction(async (tx) => {
      const before = await tx.leadFollowUp.findUnique({ where: { id: followId } });
      if (!before) throw new NotFoundException('Follow-up not found');
      const changed = await tx.leadFollowUp.updateMany({
        where: { id: followId, updatedAt: expected, status: 'PENDING' },
        data: { status: status as string | undefined, dueAt, ownerId, updatedAt: new Date() },
      });
      if (!changed.count)
        throw new ConflictException('Follow-up changed or already closed. Reload before saving.');
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'Lead',
          entityId: before.leadId,
          action: 'lead.followup.updated',
          newValues: {
            followUpId: followId,
            note,
            status: (status as string) ?? 'PENDING',
            ...(dueAt ? { dueAt: dueAt.toISOString() } : {}),
            ...(ownerId ? { ownerId } : {}),
          },
        },
      });
      return { saved: true };
    });
  }
  async mine(header: string) {
    const session = await this.auth.session(header),
      ownerId = session.adminUserId;
    const permissions = new Set(
      session.adminUser.roles.flatMap((entry) =>
        entry.role.permissions.map((item) => item.permission.code),
      ),
    );
    const [leads, sellRequests, imports, cases, followUps, customerFollowUps] = await Promise.all([
      permissions.has('leads.read')
        ? this.db.lead.findMany({
            where: { ownerId, status: { notIn: ['WON', 'LOST'] } },
            orderBy: { updatedAt: 'desc' },
            take: 100,
            select: { id: true, fullName: true, status: true },
          })
        : [],
      permissions.has('sell_requests.read')
        ? this.db.sellRequest.findMany({
            where: { ownerId, status: { notIn: ['REJECTED', 'COMPLETED'] } },
            orderBy: { updatedAt: 'desc' },
            take: 100,
            select: { id: true, reference: true, status: true },
          })
        : [],
      permissions.has('import_requests.read')
        ? this.db.importRequest.findMany({
            where: { assignedToId: ownerId, status: { not: 'DELIVERED' } },
            orderBy: { updatedAt: 'desc' },
            take: 100,
            select: { id: true, reference: true, status: true },
          })
        : [],
      permissions.has('support.read')
        ? this.db.supportCase.findMany({
            where: { ownerId, status: { notIn: ['RESOLVED', 'CLOSED'] } },
            orderBy: { updatedAt: 'desc' },
            take: 100,
            select: { id: true, subject: true, status: true },
          })
        : [],
      permissions.has('leads.read')
        ? this.db.leadFollowUp.findMany({
            where: { ownerId, status: 'PENDING' },
            orderBy: { dueAt: 'asc' },
            take: 100,
            include: { lead: { select: { fullName: true } } },
          })
        : [],
      permissions.has('support.read')
        ? this.db.supportFollowUp.findMany({
            where: { ownerId, status: 'PENDING' },
            orderBy: { dueAt: 'asc' },
            take: 100,
            select: { id: true, title: true, dueAt: true },
          })
        : [],
    ]);
    return {
      generatedAt: new Date().toISOString(),
      leads,
      sellRequests,
      imports,
      cases,
      followUps,
      customerFollowUps,
    };
  }
}
