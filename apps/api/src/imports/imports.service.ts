import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { ImportRequestStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const stages = Object.values(ImportRequestStatus);
function requestId(id: string) {
  if (!uuid.test(id)) throw new BadRequestException('Invalid import request ID');
  return id;
}

@Injectable()
export class ImportsService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService, private readonly mail: CustomerUpdateMailService) {}

  async list(header: string, query: Record<string, string>) {
    await this.auth.require(header, 'import_requests.read');
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    const where: Prisma.ImportRequestWhereInput = {};
    if (query.status) {
      if (!stages.includes(query.status as ImportRequestStatus)) throw new BadRequestException('Invalid status');
      where.status = query.status as ImportRequestStatus;
    }
    if (query.assignedToId !== undefined) {
      if (!uuid.test(query.assignedToId)) throw new BadRequestException('Invalid owner ID');
      where.assignedToId = query.assignedToId;
    }
    if (query.search !== undefined) {
      const search = query.search.trim();
      if (!search || search.length > 100) throw new BadRequestException('Invalid search');
      where.OR = [
        { reference: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { preferredMake: { contains: search, mode: 'insensitive' } },
        { preferredModel: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.db.$transaction([
      this.db.importRequest.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize }),
      this.db.importRequest.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async summary(header: string) {
    await this.auth.require(header, 'import_requests.read');
    const grouped = await this.db.importRequest.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = Object.fromEntries(stages.map(status => [status, grouped.find(row => row.status === status)?._count._all ?? 0]));
    return { total: Object.values(counts).reduce((a, b) => a + b, 0), counts };
  }

  async detail(header: string, id: string) {
    await this.auth.require(header, 'import_requests.read');
    const request = await this.db.importRequest.findUnique({ where: { id: requestId(id) }, include: { assignedTo: { select: { id: true, fullName: true, email: true, isActive: true } }, assignments: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { fromUser: { select: { id: true, fullName: true } }, toUser: { select: { id: true, fullName: true } }, assignedBy: { select: { id: true, fullName: true } } } }, history: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { changedBy: { select: { id: true, fullName: true } } } } } });
    if (!request) throw new NotFoundException('Import request not found');
    return request;
  }

  async eligibleStaff(header: string) {
    await this.auth.require(header, 'import_requests.manage');
    return this.db.adminUser.findMany({ where: { isActive: true, roles: { some: { role: { permissions: { some: { permission: { code: 'import_requests.manage' } } } } } } }, select: { id: true, fullName: true, email: true }, orderBy: [{ fullName: 'asc' }, { id: 'asc' }] });
  }

  async assign(header: string, id: string, input: unknown) {
    const actorId = await this.auth.require(header, 'import_requests.manage');
    requestId(id);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Expected a JSON object');
    const body = input as Record<string, unknown>;
    if (Object.keys(body).some(key => !['staffId', 'note', 'expectedOwnerId'].includes(key)) || !uuid.test(body.staffId as string) || typeof body.note !== 'string' || body.note.trim().length < 3 || body.note.trim().length > 2000 || (body.expectedOwnerId !== undefined && body.expectedOwnerId !== null && !uuid.test(body.expectedOwnerId as string))) throw new BadRequestException('Invalid assignment');
    const staffId = body.staffId as string;
    const note = body.note.trim();
    return this.db.$transaction(async tx => {
      const staff = await tx.adminUser.findFirst({ where: { id: staffId, isActive: true, roles: { some: { role: { permissions: { some: { permission: { code: 'import_requests.manage' } } } } } } }, select: { id: true } });
      if (!staff) throw new BadRequestException('Choose an active import staff member');
      const current = await tx.importRequest.findUnique({ where: { id }, select: { assignedToId: true } });
      if (!current) throw new NotFoundException('Import request not found');
      if (body.expectedOwnerId !== undefined && body.expectedOwnerId !== current.assignedToId) throw new ConflictException('Request owner changed; reload and retry');
      if (current.assignedToId === staffId) throw new ConflictException('Staff member already owns this request');
      const claimed = await tx.importRequest.updateMany({ where: { id, assignedToId: current.assignedToId }, data: { assignedToId: staffId } });
      if (!claimed.count) throw new ConflictException('Request owner changed; reload and retry');
      await tx.importAssignment.create({ data: { importRequestId: id, fromUserId: current.assignedToId, toUserId: staffId, assignedById: actorId, note } });
      await tx.auditLog.create({ data: { actorId, action: 'import.assignment', entityType: 'ImportRequest', entityId: id, oldValues: { assignedToId: current.assignedToId }, newValues: { assignedToId: staffId, note } } });
      return tx.importRequest.findUniqueOrThrow({ where: { id }, include: { assignedTo: { select: { id: true, fullName: true, email: true } } } });
    });
  }

  async status(header: string, id: string, input: unknown) {
    const actorId = await this.auth.require(header, 'import_requests.manage');
    requestId(id);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Expected a JSON object');
    const body = input as Record<string, unknown>;
    if (Object.keys(body).some(key => !['status', 'note'].includes(key)) || !stages.includes(body.status as ImportRequestStatus)) throw new BadRequestException('Invalid status update');
    const note = body.note === undefined ? null : body.note;
    if (note !== null && (typeof note !== 'string' || !note.trim() || note.length > 5000)) throw new BadRequestException('Invalid note');
    const next = body.status as ImportRequestStatus;
    const updated = await this.db.$transaction(async tx => {
      const current = await tx.importRequest.findUnique({ where: { id }, select: { status: true } });
      if (!current) throw new NotFoundException('Import request not found');
      if (current.status === next) throw new ConflictException('Request already has this status');
      if (stages.indexOf(next) !== stages.indexOf(current.status) + 1) throw new ConflictException('Status must advance to the next stage');
      const claimed = await tx.importRequest.updateMany({ where: { id, status: current.status }, data: { status: next } });
      if (!claimed.count) throw new ConflictException('Request status changed; reload and retry');
      await tx.importStatusHistory.create({ data: { importRequestId: id, fromStatus: current.status, toStatus: next, changedById: actorId, note: typeof note === 'string' ? note.trim() : null } });
      await tx.auditLog.create({ data: { actorId, action: 'import.status', entityType: 'ImportRequest', entityId: id, oldValues: { status: current.status }, newValues: { status: next } } });
      return tx.importRequest.findUniqueOrThrow({ where: { id } });
    });
    await this.mail.status('imports', updated.customerId, updated.reference, updated.status);
    return updated;
  }
}
