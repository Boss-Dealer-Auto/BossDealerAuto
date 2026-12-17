import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { hashToken } from '../admin/admin-auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { SellRequestStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { CustomersService } from '../customers/customers.service.js';
import { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = Object.values(SellRequestStatus);
const transitions: Record<SellRequestStatus, SellRequestStatus[]> = {
  SUBMITTED: [SellRequestStatus.UNDER_REVIEW],
  UNDER_REVIEW: [SellRequestStatus.INSPECTION_REQUIRED, SellRequestStatus.OFFER_MADE, SellRequestStatus.REJECTED],
  INSPECTION_REQUIRED: [SellRequestStatus.OFFER_MADE, SellRequestStatus.REJECTED],
  OFFER_MADE: [SellRequestStatus.ACCEPTED, SellRequestStatus.REJECTED],
  ACCEPTED: [SellRequestStatus.COMPLETED],
  REJECTED: [], COMPLETED: [],
};
function requestId(id: string) { if (!uuid.test(id)) throw new BadRequestException('Invalid seller request ID'); return id; }
function object(value: unknown, keys: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Expected a JSON object');
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some(key => !keys.includes(key))) throw new BadRequestException('Unknown field');
  return input;
}
function note(value: unknown) {
  if (typeof value !== 'string' || value.trim().length < 3 || value.trim().length > 5000) throw new BadRequestException('A note of 3 to 5000 characters is required');
  return value.trim();
}
const publicFields = ['sellerName', 'sellerPhone', 'sellerEmail', 'sellerLocation', 'make', 'model', 'trim', 'year', 'mileage', 'transmission', 'fuelType', 'colour', 'condition', 'isRegisteredOwner', 'ownerRelationship', 'expectedPrice', 'description', 'availableDocumentCodes'];
const textLimits: Record<string, number> = { sellerName: 180, sellerPhone: 40, sellerEmail: 254, sellerLocation: 160, make: 100, model: 100, trim: 100, transmission: 60, fuelType: 60, colour: 60, condition: 60, ownerRelationship: 160, description: 5000 };
function submission(input: unknown) {
  const body = object(input, publicFields);
  const data: Record<string, string | number | boolean | null> = {};
  for (const [field, max] of Object.entries(textLimits)) {
    if (body[field] === undefined) {
      if (['sellerName', 'sellerPhone', 'make', 'model'].includes(field)) throw new BadRequestException(`${field} is required`);
      continue;
    }
    const value = body[field];
    if (value === null && !['sellerName', 'sellerPhone', 'make', 'model'].includes(field)) { data[field] = null; continue; }
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`Invalid ${field}`);
    data[field] = value.trim();
  }
  if (!/^\+?[0-9][0-9 ()-]{5,38}$/.test(data.sellerPhone as string)) throw new BadRequestException('Invalid phone number');
  if (data.sellerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.sellerEmail as string)) throw new BadRequestException('Invalid email address');
  if (typeof body.year !== 'number' || !Number.isInteger(body.year) || body.year < 1886 || body.year > new Date().getFullYear() + 1) throw new BadRequestException('Invalid year');
  data.year = body.year;
  if (body.mileage !== undefined) {
    if (body.mileage !== null && (typeof body.mileage !== 'number' || !Number.isInteger(body.mileage) || body.mileage < 0 || body.mileage > 2_147_483_647)) throw new BadRequestException('Invalid mileage');
    data.mileage = body.mileage as number | null;
  }
  if (typeof body.isRegisteredOwner !== 'boolean') throw new BadRequestException('Ownership confirmation is required');
  data.isRegisteredOwner = body.isRegisteredOwner;
  if (!body.isRegisteredOwner && !data.ownerRelationship) throw new BadRequestException('Relationship to registered owner is required');
  if (body.expectedPrice !== undefined) {
    if (body.expectedPrice !== null && (typeof body.expectedPrice !== 'string' && typeof body.expectedPrice !== 'number' || !/^[1-9]\d{0,12}(?:\.\d{1,2})?$/.test(String(body.expectedPrice)))) throw new BadRequestException('Invalid expected price');
    data.expectedPrice = body.expectedPrice === null ? null : String(body.expectedPrice);
  }
  const codes = body.availableDocumentCodes === undefined ? [] : body.availableDocumentCodes;
  if (!Array.isArray(codes) || codes.length > 10 || codes.some(code => typeof code !== 'string' || !/^[a-z][a-z_]{1,79}$/.test(code)) || new Set(codes).size !== codes.length) throw new BadRequestException('Invalid document types');
  return { data, codes: codes as string[] };
}

@Injectable()
export class SellRequestsService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService, private readonly customers: CustomersService, private readonly mail: CustomerUpdateMailService) {}

  private async limit(key: string, max: number, minutes: number) {
    const keyHash = hashToken(`seller-submit:${key}`);
    const windowMs = minutes * 60_000;
    const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
    const rows = await this.db.$queryRaw<{ count: number }[]>`
      INSERT INTO admin_rate_buckets (id, key_hash, window_start, count)
      VALUES (${randomUUID()}::uuid, ${keyHash}, ${windowStart}, 1)
      ON CONFLICT (key_hash, window_start) DO UPDATE SET count = admin_rate_buckets.count + 1
      RETURNING count
    `;
    if (!rows[0] || rows[0].count > max) throw new HttpException('Try again later', HttpStatus.TOO_MANY_REQUESTS);
  }

  async submit(input: unknown, ip: string, header: string) {
    await this.limit(`ip:${ip}`, 10, 60);
    const { data, codes } = submission(input);
    const session = await this.customers.session(header);
    // The verified account identity is authoritative; a seller cannot submit a request under another email.
    if (data.sellerEmail && String(data.sellerEmail).toLowerCase() !== session.customer.email) throw new BadRequestException('Use your verified account email');
    await this.limit(`phone:${String(data.sellerPhone).replace(/[^0-9]/g, '')}`, 3, 24 * 60);
    const documents = codes.length ? await this.db.documentType.findMany({ where: { code: { in: codes } }, select: { id: true } }) : [];
    if (documents.length !== codes.length) throw new BadRequestException('Unknown document type');
    const created = await this.db.sellRequest.create({ data: {
      reference: `SELL-${randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`,
      sellerName: data.sellerName as string, sellerPhone: data.sellerPhone as string,
      customerId: session.customer.id, sellerEmail: session.customer.email,
      make: data.make as string, model: data.model as string, year: data.year as number,
      isRegisteredOwner: data.isRegisteredOwner as boolean,
      ...(Object.fromEntries(Object.entries(data).filter(([field]) => !['sellerName', 'sellerPhone', 'sellerEmail', 'make', 'model', 'year', 'isRegisteredOwner'].includes(field))) as Partial<Prisma.SellRequestUncheckedCreateInput>),
      ...(documents.length ? { documents: { create: documents.map(doc => ({ documentTypeId: doc.id, isAvailable: true })) } } : {}),
    }, select: { reference: true, status: true, createdAt: true } });
    await this.mail.submitted('selling', session.customer.email, created.reference);
    return created;
  }

  async publicStatus(reference: string, phone: string, ip: string) {
    await this.limit(`status-ip:${ip}`, 30, 60);
    if (!/^SELL-[A-F0-9]{16}$/.test(reference) || !phone || !/^\+?[0-9 ()-]{7,40}$/.test(phone)) throw new NotFoundException('Request not found');
    const request = await this.db.sellRequest.findUnique({ where: { reference }, select: { sellerPhone: true, reference: true, status: true, createdAt: true, updatedAt: true } });
    const normalize = (value: string) => { const digits = value.replace(/\D/g, ''); return digits.startsWith('0') && digits.length === 11 ? `234${digits.slice(1)}` : digits; };
    if (!request || normalize(request.sellerPhone) !== normalize(phone)) throw new NotFoundException('Request not found');
    return { reference: request.reference, status: request.status, createdAt: request.createdAt, updatedAt: request.updatedAt };
  }

  async uploadPhoto(reference: string, phone: string, file: { buffer: Buffer; size: number; mimetype: string } | undefined, ip: string) {
    await this.limit(`photo-ip:${ip}`, 40, 60);
    if (!/^SELL-[A-F0-9]{16}$/.test(reference) || !phone || !/^\+?[0-9 ()-]{7,40}$/.test(phone)) throw new NotFoundException('Seller request not found');
    const request = await this.db.sellRequest.findUnique({ where: { reference }, select: { id: true, sellerPhone: true, status: true, createdAt: true } });
    const normalize = (value: string) => { const digits = value.replace(/\D/g, ''); return digits.startsWith('0') && digits.length === 11 ? `234${digits.slice(1)}` : digits; };
    if (!request || normalize(request.sellerPhone) !== normalize(phone)) throw new NotFoundException('Seller request not found');
    if (request.status !== SellRequestStatus.SUBMITTED || Date.now() - request.createdAt.getTime() > 24 * 60 * 60_000) throw new ConflictException('Photo uploads are closed for this request');
    const count = await this.db.sellRequestImage.count({ where: { sellRequestId: request.id } });
    if (count >= 8) throw new BadRequestException('Maximum of 8 photos per request');
    if (!file?.buffer || file.size < 1 || file.size > 5 * 1024 * 1024) throw new BadRequestException('Upload an image under 5 MB');
    const bytes = file.buffer;
    const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp = bytes.length > 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    const mime = jpeg ? 'image/jpeg' : png ? 'image/png' : webp ? 'image/webp' : null;
    if (!mime || file.mimetype !== mime) throw new BadRequestException('Upload a JPEG, PNG or WebP image');
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    const key = process.env.CLOUDINARY_API_KEY;
    const secret = process.env.CLOUDINARY_API_SECRET;
    if (!cloud || !key || !secret || !/^[a-zA-Z0-9_-]+$/.test(cloud)) throw new ServiceUnavailableException('Image storage is not configured');
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(bytes)], { type: mime }), `seller.${mime.split('/')[1]}`);
    form.set('folder', 'boss-dealer/seller-requests');
    let response: Response;
    try { response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` }, body: form, signal: AbortSignal.timeout(20_000) }); }
    catch { throw new ServiceUnavailableException('Image storage is temporarily unavailable'); }
    if (!response.ok) throw new ServiceUnavailableException('Image storage rejected upload');
    const result: unknown = await response.json().catch(() => null);
    if (!result || typeof result !== 'object' || !('secure_url' in result) || !('public_id' in result) || typeof result.secure_url !== 'string' || typeof result.public_id !== 'string' || !result.secure_url.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`) || !result.public_id.startsWith('boss-dealer/seller-requests/')) throw new ServiceUnavailableException('Image storage returned an invalid response');
    return this.db.sellRequestImage.create({ data: { sellRequestId: request.id, url: result.secure_url, cloudinaryPublicId: result.public_id, sortOrder: count } });
  }

  async list(header: string, query: Record<string, string>) {
    await this.auth.require(header, 'sell_requests.read');
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    const where: Prisma.SellRequestWhereInput = {};
    if (query.status) {
      if (!statuses.includes(query.status as SellRequestStatus)) throw new BadRequestException('Invalid status');
      where.status = query.status as SellRequestStatus;
    }
    if (query.search !== undefined) {
      const search = query.search.trim();
      if (!search || search.length > 100) throw new BadRequestException('Invalid search');
      where.OR = [{ reference: { contains: search, mode: 'insensitive' } }, { sellerName: { contains: search, mode: 'insensitive' } }, { sellerPhone: { contains: search } }, { make: { contains: search, mode: 'insensitive' } }, { model: { contains: search, mode: 'insensitive' } }];
    }
    const [items, total] = await this.db.$transaction([
      this.db.sellRequest.findMany({ where, include: { owner: { select: { id: true, fullName: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize }),
      this.db.sellRequest.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async summary(header: string) {
    await this.auth.require(header, 'sell_requests.read');
    const grouped = await this.db.sellRequest.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = Object.fromEntries(statuses.map(status => [status, grouped.find(row => row.status === status)?._count._all ?? 0]));
    return { total: Object.values(counts).reduce((a, b) => a + b, 0), counts };
  }

  async detail(header: string, id: string) {
    await this.auth.require(header, 'sell_requests.read');
    const result = await this.db.sellRequest.findUnique({ where: { id: requestId(id) }, include: { owner: { select: { id: true, fullName: true } }, images: { orderBy: { sortOrder: 'asc' } }, documents: { include: { documentType: { select: { code: true, label: true } } } }, history: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { actor: { select: { id: true, fullName: true } } } } } });
    if (!result) throw new NotFoundException('Seller request not found');
    return result;
  }

  async status(header: string, id: string, input: unknown) {
    const actorId = await this.auth.require(header, 'sell_requests.manage');
    requestId(id);
    const body = object(input, ['status', 'note', 'offerPrice']);
    if (!statuses.includes(body.status as SellRequestStatus)) throw new BadRequestException('Invalid status');
    const next = body.status as SellRequestStatus;
    const message = note(body.note);
    if (next !== SellRequestStatus.OFFER_MADE && body.offerPrice !== undefined) throw new BadRequestException('Offer price is only accepted when making an offer');
    const price = body.offerPrice;
    if (next === SellRequestStatus.OFFER_MADE && (typeof price !== 'string' || !/^(?:[1-9]\d{0,12})(?:\.\d{1,2})?$/.test(price))) throw new BadRequestException('A positive NGN offerPrice is required');
    const updated = await this.db.$transaction(async tx => {
      const current = await tx.sellRequest.findUnique({ where: { id }, select: { status: true } });
      if (!current) throw new NotFoundException('Seller request not found');
      if (!transitions[current.status].includes(next)) throw new ConflictException('Invalid seller review transition');
      const changed = await tx.sellRequest.updateMany({ where: { id, status: current.status }, data: { status: next, ...(next === SellRequestStatus.OFFER_MADE ? { offerPrice: price as string } : {}) } });
      if (!changed.count) throw new ConflictException('Seller request changed; reload and retry');
      await tx.sellRequestActivity.create({ data: { sellRequestId: id, actorId, kind: 'STATUS', fromStatus: current.status, toStatus: next, note: message } });
      await tx.auditLog.create({ data: { actorId, action: 'sell.status', entityType: 'SellRequest', entityId: id, oldValues: { status: current.status }, newValues: { status: next, ...(next === SellRequestStatus.OFFER_MADE ? { offerPrice: price as string } : {}) } } });
      return tx.sellRequest.findUniqueOrThrow({ where: { id } });
    });
    await this.mail.status('selling', updated.customerId, updated.reference, updated.status);
    return updated;
  }

  async note(header: string, id: string, input: unknown) {
    const actorId = await this.auth.require(header, 'sell_requests.manage');
    requestId(id);
    const body = object(input, ['note']);
    const message = note(body.note);
    return this.db.$transaction(async tx => {
      const existing = await tx.sellRequest.findUnique({ where: { id }, select: { id: true } });
      if (!existing) throw new NotFoundException('Seller request not found');
      const entry = await tx.sellRequestActivity.create({ data: { sellRequestId: id, actorId, kind: 'NOTE', note: message } });
      await tx.auditLog.create({ data: { actorId, action: 'sell.note', entityType: 'SellRequest', entityId: id } });
      return entry;
    });
  }
}
