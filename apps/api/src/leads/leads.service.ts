import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { VehiclesService } from '../vehicles/vehicles.service.js';
import { LeadStatus, VehicleStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { CustomersService } from '../customers/customers.service.js';
import { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = Object.values(LeadStatus);
function bodyObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Expected a JSON object');
  return input as Record<string, unknown>;
}
function requiredText(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`${field} must be a nonempty string of at most ${max} characters`);
  return value.trim();
}
function optionalText(value: unknown, field: string, max: number): string | null {
  return value === null ? null : requiredText(value, field, max);
}
function leadId(id: string): string {
  if (!uuid.test(id)) throw new BadRequestException('Invalid lead ID');
  return id;
}

@Injectable()
export class LeadsService {
  constructor(private readonly db: PrismaService, private readonly vehicles: VehiclesService, private readonly customers: CustomersService, private readonly mail: CustomerUpdateMailService) {}

  authorize(header: string | undefined, permission: 'leads.read' | 'leads.manage') {
    return this.vehicles.authorize(header, permission);
  }

  async submit(input: unknown, header?: string) {
    const body = bodyObject(input);
    if (Object.keys(body).some(key => !['vehicleId', 'fullName', 'phone', 'email', 'message'].includes(key))) throw new BadRequestException('Unknown enquiry field');
    const vehicleId = requiredText(body.vehicleId, 'vehicleId', 36);
    if (!uuid.test(vehicleId)) throw new BadRequestException('Invalid vehicle ID');
    const vehicle = await this.db.vehicle.findFirst({ where: { id: vehicleId, status: VehicleStatus.AVAILABLE, isPublished: true }, select: { id: true } });
    if (!vehicle) throw new NotFoundException('Vehicle not available');
    const fullName = requiredText(body.fullName, 'fullName', 180);
    const phone = requiredText(body.phone, 'phone', 40);
    if (!/^\+?[0-9][0-9 ()-]{5,38}$/.test(phone)) throw new BadRequestException('Invalid phone number');
    const email = body.email === undefined || body.email === null ? null : optionalText(body.email, 'email', 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Invalid email address');
    const message = body.message === undefined || body.message === null ? null : optionalText(body.message, 'message', 5000);
    const session = header ? await this.customers.session(header) : null;
    if (session && email && email.toLowerCase() !== session.customer.email) throw new BadRequestException('Use your verified account email');
    const lead = await this.db.lead.create({ data: { vehicleId, fullName, phone, email: session?.customer.email ?? email, message, source: 'vehicle_enquiry', ...(session ? { customerId: session.customer.id } : {}) } });
    await this.mail.submitted('enquiries', session?.customer.email ?? email, lead.id);
    return { id: lead.id, status: lead.status, createdAt: lead.createdAt };
  }

  async list(query: Record<string, string>) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    const where: Prisma.LeadWhereInput = {};
    if (query.status) {
      if (!statuses.includes(query.status as LeadStatus)) throw new BadRequestException('Invalid status');
      where.status = query.status as LeadStatus;
    }
    if (query.vehicleId) {
      if (!uuid.test(query.vehicleId)) throw new BadRequestException('Invalid vehicle ID');
      where.vehicleId = query.vehicleId;
    }
    if (query.search) {
      const term = requiredText(query.search, 'search', 100);
      where.OR = [{ fullName: { contains: term, mode: 'insensitive' } }, { phone: { contains: term } }, { vehicle: { is: { OR: [{ make: { contains: term, mode: 'insensitive' } }, { model: { contains: term, mode: 'insensitive' } }, { slug: { contains: term, mode: 'insensitive' } }] } } }];
    }
    const [items, total] = await this.db.$transaction([
      this.db.lead.findMany({ where, include: { owner: { select: { id: true, fullName: true } }, vehicle: { select: { id: true, slug: true, make: true, model: true, year: true, price: true, status: true, images: { take: 1, orderBy: { sortOrder: 'asc' } } } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize }),
      this.db.lead.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async summary() {
    const grouped = await this.db.lead.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = Object.fromEntries(statuses.map(status => [status, grouped.find(row => row.status === status)?._count._all ?? 0]));
    return { total: Object.values(counts).reduce((a, b) => a + b, 0), counts };
  }

  async detail(id: string) {
    const lead = await this.db.lead.findUnique({ where: { id: leadId(id) }, include: { owner: { select: { id: true, fullName: true } }, vehicle: { select: { id: true, slug: true, make: true, model: true, year: true, price: true, status: true, images: { take: 1, orderBy: { sortOrder: 'asc' } } } } } });
    if (!lead) throw new NotFoundException('Lead not found');
    const activity = await this.db.auditLog.findMany({ where: { entityType: 'Lead', entityId: id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { id: true, action: true, actorId: true, oldValues: true, newValues: true, createdAt: true } });
    return { ...lead, activity };
  }

  async updateStatus(id: string, input: unknown, actor: string) {
    const body = bodyObject(input);
    if (Object.keys(body).length !== 1 || !statuses.includes(body.status as LeadStatus)) throw new BadRequestException('A valid status is required');
    const before = await this.db.lead.findUnique({ where: { id: leadId(id) } });
    if (!before) throw new NotFoundException('Lead not found');
    const status = body.status as LeadStatus;
    if (before.status === status) throw new ConflictException('Lead is already in this stage');
    const lead = await this.db.$transaction(async tx => {
      const updated = await tx.lead.update({ where: { id, status: before.status }, data: { status } });
      await tx.auditLog.create({ data: { actorId: actor, action: 'lead.status', entityType: 'Lead', entityId: id, oldValues: { status: before.status }, newValues: { status } } });
      return updated;
    });
    await this.mail.status('enquiries', lead.customerId, lead.id, lead.status);
    return lead;
  }

  async addNote(id: string, input: unknown, actor: string) {
    const body = bodyObject(input);
    if (Object.keys(body).length !== 1) throw new BadRequestException('Only note is accepted');
    const note = requiredText(body.note, 'note', 5000);
    const lead = await this.db.lead.findUnique({ where: { id: leadId(id) }, select: { id: true } });
    if (!lead) throw new NotFoundException('Lead not found');
    return this.db.auditLog.create({ data: { actorId: actor, action: 'lead.note', entityType: 'Lead', entityId: id, newValues: { note } }, select: { id: true, actorId: true, action: true, newValues: true, createdAt: true } });
  }
}
