import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const caseStatuses = ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'];
const categories = ['GENERAL', 'SERVICE', 'WARRANTY', 'HANDOVER'];
const priorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
const followStatuses = ['PENDING', 'COMPLETED', 'CANCELLED'];
const contact = { id: true, fullName: true, email: true, phone: true } as const;
const ownerSelect = { id: true, fullName: true } as const;
const caseInclude = { customer: { select: contact }, owner: { select: ownerSelect }, lead: { select: { id: true, status: true, vehicle: { select: { year: true, make: true, model: true } } } }, importRequest: { select: { id: true, reference: true, status: true } } } as const;
const followInclude = { customer: { select: contact }, owner: { select: ownerSelect }, supportCase: { select: { id: true, subject: true } } } as const;

function body(input: unknown, keys: string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Expected a JSON object');
  const data = input as Record<string, unknown>;
  if (Object.keys(data).some(key => !keys.includes(key))) throw new BadRequestException('Unknown field');
  return data;
}
function text(value: unknown, name: string, max = 5000) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`Invalid ${name}`);
  return value.trim();
}
function id(value: unknown) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new BadRequestException('Invalid record ID');
  return value;
}
function choice(value: unknown, values: string[], name: string) {
  if (typeof value !== 'string' || !values.includes(value)) throw new BadRequestException(`Invalid ${name}`);
  return value;
}
function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(Date.parse(value))) throw new BadRequestException('Use an ISO date and time with timezone');
  const day = value.slice(0, 10);
  const calendar = new Date(`${day}T00:00:00Z`);
  if (calendar.toISOString().slice(0, 10) !== day) throw new BadRequestException('Invalid calendar date');
  return new Date(value);
}
function page(query: Record<string, string>, extra: string[] = []) {
  if (Object.keys(query).some(key => !['page', 'pageSize', 'search', ...extra].includes(key))) throw new BadRequestException('Unknown filter');
  const pageNumber = Number(query.page ?? 1), pageSize = Number(query.pageSize ?? 20);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 100000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
  if ((query.search?.length ?? 0) > 180) throw new BadRequestException('Search is too long');
  return { page: pageNumber, pageSize, skip: (pageNumber - 1) * pageSize, search: query.search?.trim() ?? '' };
}

@Injectable()
export class SupportService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService) {}

  private async customer(customerId: string) {
    if (!await this.db.customer.count({ where: { id: customerId } })) throw new NotFoundException('Customer not found');
  }
  private async owner(value: unknown): Promise<string | null> {
    if (value === null) return null;
    const ownerId = id(value);
    const eligible = await this.db.adminUser.count({ where: { id: ownerId, isActive: true, roles: { some: { role: { permissions: { some: { permission: { code: 'support.manage' } } } } } } } });
    if (!eligible) throw new BadRequestException('Owner must be active staff with customer support access');
    return ownerId;
  }
  async owners(header: string) {
    await this.auth.require(header, 'support.read');
    return this.db.adminUser.findMany({ where: { isActive: true, roles: { some: { role: { permissions: { some: { permission: { code: 'support.manage' } } } } } } }, select: ownerSelect, orderBy: [{ fullName: 'asc' }, { id: 'asc' }] });
  }
  async summary(header: string) {
    await this.auth.require(header, 'support.read');
    const now = new Date();
    // Support due-day counters use the business timezone, Africa/Lagos (UTC+1).
    const lagosDay = new Date(now.getTime() + 3600000).toISOString().slice(0, 10);
    const start = new Date(`${lagosDay}T00:00:00+01:00`), end = new Date(start.getTime() + 86400000);
    return this.db.$transaction(async tx => {
      const [customers, openCases, waitingCustomer, resolvedCases, dueToday, overdue, upcoming, afterSales] = await Promise.all([
        tx.customer.count(), tx.supportCase.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER'] } } }),
        tx.supportCase.count({ where: { status: 'WAITING_CUSTOMER' } }), tx.supportCase.count({ where: { status: { in: ['RESOLVED', 'CLOSED'] } } }),
        tx.supportFollowUp.count({ where: { status: 'PENDING', dueAt: { gte: start, lt: end } } }),
        tx.supportFollowUp.count({ where: { status: 'PENDING', dueAt: { lt: now } } }),
        tx.supportFollowUp.count({ where: { status: 'PENDING', dueAt: { gte: end } } }),
        tx.supportCase.groupBy({ by: ['category'], where: { category: { not: 'GENERAL' } }, _count: { _all: true } }),
      ]);
      return { generatedAt: now.toISOString(), customers, openCases, waitingCustomer, resolvedCases, dueToday, overdue, upcoming, timezone: 'Africa/Lagos', afterSales: Object.fromEntries(categories.filter(category => category !== 'GENERAL').map(category => [category, afterSales.find(row => row.category === category)?._count._all ?? 0])) };
    }, { isolationLevel: 'RepeatableRead' });
  }
  async customers(header: string, query: Record<string, string>) {
    await this.auth.require(header, 'support.read');
    const params = page(query);
    const where: Prisma.CustomerWhereInput = params.search ? { OR: ['fullName', 'email', 'phone'].map(field => ({ [field]: { contains: params.search, mode: 'insensitive' } })) } : {};
    return this.db.$transaction(async tx => {
      const [total, items] = await Promise.all([tx.customer.count({ where }), tx.customer.findMany({ where, skip: params.skip, take: params.pageSize, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], select: { ...contact, createdAt: true, updatedAt: true, _count: { select: { leads: true, sellRequests: true, importRequests: true, supportCases: true, supportFollowUps: true } } } })]);
      return { items, total, page: params.page, pageSize: params.pageSize };
    }, { isolationLevel: 'RepeatableRead' });
  }
  async profile(header: string, customerId: string) {
    await this.auth.require(header, 'support.read'); id(customerId);
    const customer = await this.db.customer.findUnique({ where: { id: customerId }, select: { ...contact, createdAt: true, updatedAt: true, verifiedAt: true } });
    if (!customer) throw new NotFoundException('Customer not found');
    const [leads, selling, imports, cases, followUps] = await Promise.all([
      this.db.lead.findMany({ where: { customerId }, take: 20, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, status: true, createdAt: true, vehicle: { select: { year: true, make: true, model: true } } } }),
      this.db.sellRequest.findMany({ where: { customerId }, take: 20, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, reference: true, make: true, model: true, year: true, status: true, createdAt: true } }),
      this.db.importRequest.findMany({ where: { customerId }, take: 20, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, reference: true, preferredMake: true, preferredModel: true, status: true, createdAt: true } }),
      this.db.supportCase.findMany({ where: { customerId }, take: 20, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], include: caseInclude }),
      this.db.supportFollowUp.findMany({ where: { customerId }, take: 20, orderBy: [{ dueAt: 'asc' }, { id: 'asc' }], include: followInclude }),
    ]);
    return { customer, leads, selling, imports, cases, followUps };
  }
  async completedSales(header: string, customerId: string) {
    await this.auth.require(header, 'support.read'); id(customerId); await this.customer(customerId);
    const [leads, imports] = await Promise.all([
      this.db.lead.findMany({ where: { customerId, status: 'WON' }, take: 100, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], select: { id: true, vehicle: { select: { year: true, make: true, model: true } } } }),
      this.db.importRequest.findMany({ where: { customerId, status: 'DELIVERED' }, take: 100, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], select: { id: true, reference: true, preferredMake: true, preferredModel: true } }),
    ]);
    return { leads, imports };
  }
  async cases(header: string, query: Record<string, string>) {
    await this.auth.require(header, 'support.read'); const params = page(query, ['status', 'category', 'customerId']);
    const where: Prisma.SupportCaseWhereInput = {};
    if (query.status) where.status = choice(query.status, caseStatuses, 'status');
    if (query.category === 'AFTER_SALES') where.category = { not: 'GENERAL' };
    else if (query.category) where.category = choice(query.category, categories, 'category');
    if (query.customerId) where.customerId = id(query.customerId);
    if (params.search) where.OR = [{ subject: { contains: params.search, mode: 'insensitive' } }, { customer: { email: { contains: params.search, mode: 'insensitive' } } }, { customer: { fullName: { contains: params.search, mode: 'insensitive' } } }];
    return this.db.$transaction(async tx => {
      const [total, items] = await Promise.all([tx.supportCase.count({ where }), tx.supportCase.findMany({ where, skip: params.skip, take: params.pageSize, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], include: caseInclude })]);
      return { items, total, page: params.page, pageSize: params.pageSize };
    }, { isolationLevel: 'RepeatableRead' });
  }
  async caseDetail(header: string, caseId: string) {
    await this.auth.require(header, 'support.read'); id(caseId);
    const entry = await this.db.supportCase.findUnique({ where: { id: caseId }, include: caseInclude });
    if (!entry) throw new NotFoundException('Support case not found');
    const activity = await this.db.auditLog.findMany({ where: { entityType: 'SupportCase', entityId: caseId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50, select: { id: true, action: true, newValues: true, createdAt: true, actor: { select: { fullName: true } } } });
    return { ...entry, activity };
  }
  async createCase(header: string, input: unknown) {
    const actorId = await this.auth.require(header, 'support.manage');
    const data = body(input, ['customerId', 'subject', 'description', 'category', 'priority', 'ownerId', 'leadId', 'importRequestId']);
    const customerId = id(data.customerId); await this.customer(customerId);
    const category = choice(data.category ?? 'GENERAL', categories, 'category');
    const subject = text(data.subject, 'subject', 240), description = text(data.description, 'description');
    const priority = choice(data.priority ?? 'NORMAL', priorities, 'priority');
    const ownerId = await this.owner(data.ownerId === undefined ? actorId : data.ownerId);
    const leadId = data.leadId ? id(data.leadId) : null, importRequestId = data.importRequestId ? id(data.importRequestId) : null;
    if (leadId && importRequestId) throw new BadRequestException('Link one completed sale or delivered import');
    if (category !== 'GENERAL' && !leadId && !importRequestId) throw new BadRequestException('After-sales cases require a won enquiry or delivered import');
    return this.db.$transaction(async tx => {
      if (leadId && !await tx.lead.count({ where: { id: leadId, customerId, status: 'WON' } })) throw new BadRequestException('Sale must be a won enquiry belonging to this customer');
      if (importRequestId && !await tx.importRequest.count({ where: { id: importRequestId, customerId, status: 'DELIVERED' } })) throw new BadRequestException('Import must be delivered and belong to this customer');
      const entry = await tx.supportCase.create({ data: { customerId, subject, description, category, priority, ownerId, leadId, importRequestId }, include: caseInclude });
      await tx.auditLog.create({ data: { actorId, action: 'support.case.created', entityType: 'SupportCase', entityId: entry.id, newValues: { subject, category, priority, ownerId, note: description } } });
      return entry;
    });
  }
  async updateCase(header: string, caseId: string, input: unknown) {
    const actorId = await this.auth.require(header, 'support.manage'); id(caseId);
    const data = body(input, ['expectedUpdatedAt', 'status', 'priority', 'ownerId', 'note']);
    const expectedUpdatedAt = date(data.expectedUpdatedAt);
    const status = data.status === undefined ? undefined : choice(data.status, caseStatuses, 'status');
    const priority = data.priority === undefined ? undefined : choice(data.priority, priorities, 'priority');
    const ownerId = data.ownerId === undefined ? undefined : await this.owner(data.ownerId);
    const note = text(data.note, 'internal note');
    return this.db.$transaction(async tx => {
      const entry = await tx.supportCase.findUnique({ where: { id: caseId } });
      if (!entry) throw new NotFoundException('Support case not found');
      const updatedAt = new Date(Math.max(Date.now(), entry.updatedAt.getTime() + 1));
      const changed = await tx.supportCase.updateMany({ where: { id: caseId, updatedAt: expectedUpdatedAt }, data: { status, priority, ownerId, updatedAt, ...(status ? { resolvedAt: ['RESOLVED', 'CLOSED'].includes(status) ? entry.resolvedAt ?? updatedAt : null } : {}) } });
      if (!changed.count) throw new ConflictException('Case changed. Reload before saving.');
      await tx.auditLog.create({ data: { actorId, action: 'support.case.updated', entityType: 'SupportCase', entityId: caseId, oldValues: { status: entry.status, priority: entry.priority, ownerId: entry.ownerId }, newValues: { status: status ?? entry.status, priority: priority ?? entry.priority, ownerId: ownerId === undefined ? entry.ownerId : ownerId, note } } });
      return tx.supportCase.findUnique({ where: { id: caseId }, include: caseInclude });
    });
  }
  async followUps(header: string, query: Record<string, string>) {
    await this.auth.require(header, 'support.read'); const params = page(query, ['status', 'customerId', 'due']);
    const where: Prisma.SupportFollowUpWhereInput = {};
    if (query.status) where.status = choice(query.status, followStatuses, 'status');
    if (query.customerId) where.customerId = id(query.customerId);
    if (params.search) where.title = { contains: params.search, mode: 'insensitive' };
    if (query.due) {
      choice(query.due, ['OVERDUE', 'TODAY', 'UPCOMING'], 'due filter');
      const now = new Date(), day = new Date(now.getTime() + 3600000).toISOString().slice(0, 10);
      const start = new Date(`${day}T00:00:00+01:00`), end = new Date(start.getTime() + 86400000);
      where.status = 'PENDING';
      where.dueAt = query.due === 'OVERDUE' ? { lt: now } : query.due === 'TODAY' ? { gte: start, lt: end } : { gte: end };
    }
    return this.db.$transaction(async tx => {
      const [total, items] = await Promise.all([tx.supportFollowUp.count({ where }), tx.supportFollowUp.findMany({ where, skip: params.skip, take: params.pageSize, orderBy: [{ dueAt: 'asc' }, { id: 'asc' }], include: followInclude })]);
      return { items, total, page: params.page, pageSize: params.pageSize };
    }, { isolationLevel: 'RepeatableRead' });
  }
  async createFollowUp(header: string, input: unknown) {
    const actorId = await this.auth.require(header, 'support.manage');
    const data = body(input, ['customerId', 'caseId', 'title', 'notes', 'dueAt', 'ownerId']);
    const customerId = id(data.customerId); await this.customer(customerId);
    const title = text(data.title, 'title', 240), notes = data.notes ? text(data.notes, 'notes') : null, dueAt = date(data.dueAt);
    const ownerId = await this.owner(data.ownerId === undefined ? actorId : data.ownerId), caseId = data.caseId ? id(data.caseId) : null;
    return this.db.$transaction(async tx => {
      if (caseId && !await tx.supportCase.count({ where: { id: caseId, customerId } })) throw new BadRequestException('Case must belong to the selected customer');
      const entry = await tx.supportFollowUp.create({ data: { customerId, title, notes, dueAt, ownerId, caseId }, include: followInclude });
      await tx.auditLog.create({ data: { actorId, action: 'support.followup.created', entityType: 'SupportFollowUp', entityId: entry.id, newValues: { title, dueAt: dueAt.toISOString(), ownerId, note: notes } } });
      return entry;
    });
  }
  async followUpDetail(header: string, followId: string) {
    await this.auth.require(header, 'support.read'); id(followId);
    const entry = await this.db.supportFollowUp.findUnique({ where: { id: followId }, include: followInclude });
    if (!entry) throw new NotFoundException('Follow-up not found');
    const activity = await this.db.auditLog.findMany({ where: { entityType: 'SupportFollowUp', entityId: followId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50, select: { id: true, action: true, newValues: true, createdAt: true, actor: { select: { fullName: true } } } });
    return { ...entry, activity };
  }
  async updateFollowUp(header: string, followId: string, input: unknown) {
    const actorId = await this.auth.require(header, 'support.manage'); id(followId);
    const data = body(input, ['expectedUpdatedAt', 'status', 'dueAt', 'ownerId', 'note']);
    const expectedUpdatedAt = date(data.expectedUpdatedAt), note = text(data.note, 'completion or update note');
    const status = data.status === undefined ? undefined : choice(data.status, followStatuses, 'status');
    const dueAt = data.dueAt === undefined ? undefined : date(data.dueAt);
    const ownerId = data.ownerId === undefined ? undefined : await this.owner(data.ownerId);
    return this.db.$transaction(async tx => {
      const entry = await tx.supportFollowUp.findUnique({ where: { id: followId } });
      if (!entry) throw new NotFoundException('Follow-up not found');
      const updatedAt = new Date(Math.max(Date.now(), entry.updatedAt.getTime() + 1));
      const changed = await tx.supportFollowUp.updateMany({ where: { id: followId, updatedAt: expectedUpdatedAt }, data: { status, dueAt, ownerId, updatedAt, ...(status ? { completedAt: status === 'COMPLETED' ? updatedAt : null } : {}) } });
      if (!changed.count) throw new ConflictException('Follow-up changed. Reload before saving.');
      await tx.auditLog.create({ data: { actorId, action: 'support.followup.updated', entityType: 'SupportFollowUp', entityId: followId, oldValues: { status: entry.status, dueAt: entry.dueAt.toISOString(), ownerId: entry.ownerId }, newValues: { status: status ?? entry.status, dueAt: (dueAt ?? entry.dueAt).toISOString(), ownerId: ownerId === undefined ? entry.ownerId : ownerId, note } } });
      return tx.supportFollowUp.findUnique({ where: { id: followId }, include: followInclude });
    });
  }
}
