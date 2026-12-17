import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { VehicleStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';

const fields = ['make', 'model', 'trim', 'year', 'price', 'currency', 'mileage', 'condition', 'transmission', 'fuelType', 'engine', 'colour', 'vin', 'location', 'description', 'features', 'featureGroups', 'isFeatured'] as const;
const groupKeys = ['performance', 'comfort', 'safety', 'climate'] as const;
const statuses = Object.values(VehicleStatus);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Expected a JSON object');
  return value as Record<string, unknown>;
}
function string(value: unknown, name: string, max = 255): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`${name} must be a nonempty string of at most ${max} characters`);
  return value.trim();
}
function integer(value: unknown, name: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw new BadRequestException(`${name} must be an integer between ${min} and ${max}`);
  return value;
}
function vehicleData(input: unknown, create: boolean): Record<string, unknown> {
  const body = object(input);
  if (Object.keys(body).some(key => !(fields as readonly string[]).includes(key))) throw new BadRequestException('Unknown or protected vehicle field');
  if (create && ['make', 'model', 'year', 'price'].some(key => body[key] === undefined)) throw new BadRequestException('make, model, year and price are required');
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (value === null) {
      if (['make', 'model', 'year', 'price', 'currency', 'isFeatured'].includes(key)) throw new BadRequestException(`${key} cannot be null`);
      data[key] = null;
    } else if (key === 'year') data[key] = integer(value, key, 1886, new Date().getFullYear() + 1);
    else if (key === 'mileage') data[key] = integer(value, key);
    else if (key === 'price') {
      if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d{1,13}(\.\d{1,2})?$/.test(String(value))) throw new BadRequestException('price must be a nonnegative amount with at most two decimal places');
      data[key] = String(value);
    } else if (key === 'isFeatured') {
      if (typeof value !== 'boolean') throw new BadRequestException('isFeatured must be a boolean');
      data[key] = value;
    } else if (key === 'featureGroups') {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(group => !groupKeys.includes(group as typeof groupKeys[number]))) throw new BadRequestException('Invalid feature groups');
      const groups = value as Record<string, unknown>;
      if (Object.values(groups).some(items => !Array.isArray(items) || items.length > 30 || items.some(item => typeof item !== 'string' || !item.trim() || item.length > 160))) throw new BadRequestException('Each feature group must contain up to 30 short feature names');
      data[key] = Object.fromEntries(Object.entries(groups).map(([group, items]) => [group, [...new Set((items as string[]).map(item => item.trim()))]]));
    } else if (key === 'features') {
      if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) throw new BadRequestException('features must be an array of strings');
      data[key] = value;
    } else data[key] = string(value, key, ({ make: 100, model: 100, trim: 100, currency: 3, condition: 60, transmission: 60, fuelType: 60, engine: 100, colour: 60, vin: 40, location: 160, description: 10000 } as Record<string, number>)[key] ?? 255);
  }
  if (data.currency && !/^[A-Z]{3}$/.test(data.currency as string)) throw new BadRequestException('currency must be a three letter uppercase code');
  return data;
}

@Injectable()
export class VehiclesService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService) {}

  async authorize(header: string | undefined, permission: string): Promise<string> {
    return this.auth.require(header, permission);
  }

  async list(query: Record<string, string>, admin: boolean) {
    const page = query.page === undefined ? 1 : integer(Number(query.page), 'page', 1);
    const pageSize = query.pageSize === undefined ? 20 : integer(Number(query.pageSize), 'pageSize', 1, 100);
    const where: Prisma.VehicleWhereInput = admin ? {} : { status: VehicleStatus.AVAILABLE, isPublished: true };
    if (admin && query.status) {
      if (!statuses.includes(query.status as VehicleStatus)) throw new BadRequestException('Invalid status');
      where.status = query.status as VehicleStatus;
    }
    if (query.make) where.make = { contains: string(query.make, 'make', 100), mode: 'insensitive' };
    if (query.model) where.model = { equals: string(query.model, 'model', 100), mode: 'insensitive' };
    if (query.location) where.location = { contains: string(query.location, 'location', 160), mode: 'insensitive' };
    if (query.search) {
      const term = string(query.search, 'search', 100);
      where.OR = [{ make: { contains: term, mode: 'insensitive' } }, { model: { contains: term, mode: 'insensitive' } }, { slug: { contains: term, mode: 'insensitive' } }];
    }
    if (query.featured !== undefined) {
      if (!['true', 'false'].includes(query.featured)) throw new BadRequestException('Invalid featured filter');
      where.isFeatured = query.featured === 'true';
    }
    const amount = (value: string, name: string) => {
      if (!/^\d{1,13}(\.\d{1,2})?$/.test(value)) throw new BadRequestException(`Invalid ${name}`);
      return value;
    };
    const year = (value: string, name: string) => integer(Number(value), name, 1886, new Date().getFullYear() + 1);
    const minPrice = query.minPrice === undefined ? undefined : amount(query.minPrice, 'minPrice');
    const maxPrice = query.maxPrice === undefined ? undefined : amount(query.maxPrice, 'maxPrice');
    if (minPrice !== undefined && maxPrice !== undefined && Number(minPrice) > Number(maxPrice)) throw new BadRequestException('minPrice must not exceed maxPrice');
    if (minPrice !== undefined || maxPrice !== undefined) { where.currency = 'NGN'; where.price = { ...(minPrice === undefined ? {} : { gte: minPrice }), ...(maxPrice === undefined ? {} : { lte: maxPrice }) }; }
    const minYear = query.minYear === undefined ? undefined : year(query.minYear, 'minYear');
    const maxYear = query.maxYear === undefined ? undefined : year(query.maxYear, 'maxYear');
    if (minYear !== undefined && maxYear !== undefined && minYear > maxYear) throw new BadRequestException('minYear must not exceed maxYear');
    if (minYear !== undefined || maxYear !== undefined) where.year = { ...(minYear === undefined ? {} : { gte: minYear }), ...(maxYear === undefined ? {} : { lte: maxYear }) };
    if (query.condition) where.condition = { equals: string(query.condition, 'condition', 60), mode: 'insensitive' };
    if (query.transmission) where.transmission = { equals: string(query.transmission, 'transmission', 60), mode: 'insensitive' };
    const sorting = { newest: { createdAt: 'desc' }, oldest: { createdAt: 'asc' }, price_asc: { price: 'asc' }, price_desc: { price: 'desc' }, year_desc: { year: 'desc' }, year_asc: { year: 'asc' } } as const;
    const sort = query.sort ?? 'newest';
    if (!(sort in sorting)) throw new BadRequestException('Invalid sort');
    const orderBy = [sorting[sort as keyof typeof sorting], { id: 'asc' as const }];
    const [items, total] = await this.db.$transaction([
      this.db.vehicle.findMany({ where, include: { images: { orderBy: { sortOrder: 'asc' } } }, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
      this.db.vehicle.count({ where }),
    ]);
    return { items: items.map(item => this.present(item, admin)), total, page, pageSize };
  }

  async publicFilters() {
    const vehicles = await this.db.vehicle.findMany({
      where: { status: VehicleStatus.AVAILABLE, isPublished: true },
      select: { make: true, model: true, location: true, condition: true, transmission: true },
    });
    const sort = (values: (string | null)[]) => [...new Set(values.filter((value): value is string => Boolean(value?.trim())))].sort((a, b) => a.localeCompare(b));
    return {
      makes: sort(vehicles.map(vehicle => vehicle.make)),
      models: vehicles.map(vehicle => ({ make: vehicle.make, model: vehicle.model })).filter((value, index, all) => all.findIndex(other => other.make === value.make && other.model === value.model) === index).sort((a, b) => a.model.localeCompare(b.model)),
      locations: sort(vehicles.map(vehicle => vehicle.location)),
      conditions: sort(vehicles.map(vehicle => vehicle.condition)),
      transmissions: sort(vehicles.map(vehicle => vehicle.transmission)),
    };
  }

  async summary() {
    const grouped = await this.db.vehicle.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = Object.fromEntries(statuses.map(status => [status, grouped.find(row => row.status === status)?._count._all ?? 0]));
    return { total: Object.values(counts).reduce((a, b) => a + b, 0), counts };
  }

  private present<T extends { vin: string | null; createdById: string | null; videoPublicId: string | null }>(item: T, admin: boolean) {
    if (admin) return item;
    const { vin, createdById, videoPublicId, ...publicItem } = item;
    void vin; void createdById; void videoPublicId;
    return publicItem;
  }
  async detail(id: string) {
    if (!uuid.test(id)) throw new BadRequestException('Invalid vehicle ID');
    const item = await this.db.vehicle.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: 'asc' } } } });
    if (!item) throw new NotFoundException('Vehicle not found');
    return item;
  }
  async delete(id: string, actor: string) {
    if (!uuid.test(id)) throw new BadRequestException('Invalid vehicle ID');
    return this.db.$transaction(async tx => {
      const before = await tx.vehicle.findUnique({ where: { id }, select: { id: true, slug: true, status: true, isPublished: true, _count: { select: { leads: true, images: true } } } });
      if (!before) throw new NotFoundException('Vehicle not found');
      if (before.isPublished || (before.status !== VehicleStatus.DRAFT && before.status !== VehicleStatus.ARCHIVED)) throw new ConflictException('Hide and archive this vehicle before deleting it');
      if (before._count.leads) throw new ConflictException('This vehicle has customer leads and cannot be deleted; keep it archived');
      const deleted = await tx.vehicle.deleteMany({ where: { id, isPublished: false, status: { in: [VehicleStatus.DRAFT, VehicleStatus.ARCHIVED] }, leads: { none: {} } } });
      if (!deleted.count) throw new ConflictException('Vehicle changed; reload and try again');
      await tx.auditLog.create({ data: { actorId: actor, action: 'vehicle.delete', entityType: 'Vehicle', entityId: id, oldValues: { slug: before.slug, status: before.status, imageCount: before._count.images } } });
      return { deleted: true, id };
    });
  }
  async publicDetail(slug: string) {
    const item = await this.db.vehicle.findFirst({ where: { slug, status: VehicleStatus.AVAILABLE, isPublished: true }, include: { images: { orderBy: { sortOrder: 'asc' } } } });
    if (!item) throw new NotFoundException('Vehicle not found');
    return this.present(item, false);
  }
  async publicSimilar(slug: string) {
    const current = await this.db.vehicle.findFirst({ where: { slug, status: VehicleStatus.AVAILABLE, isPublished: true }, select: { id: true, make: true, model: true, year: true, price: true } });
    if (!current) throw new NotFoundException('Vehicle not found');
    const matches = await this.db.vehicle.findMany({
      where: { id: { not: current.id }, make: { equals: current.make, mode: 'insensitive' }, status: VehicleStatus.AVAILABLE, isPublished: true },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' }, take: 30,
    });
    const others = matches.length >= 3 ? [] : await this.db.vehicle.findMany({
      where: { id: { notIn: [current.id, ...matches.map(item => item.id)] }, status: VehicleStatus.AVAILABLE, isPublished: true },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' }, take: 30,
    });
    const candidates = [...matches, ...others];
    const price = Number(current.price);
    return candidates.sort((a, b) => {
      const score = (item: typeof a) => (item.make.toLowerCase() === current.make.toLowerCase() ? 100 : 0) + (item.model.toLowerCase() === current.model.toLowerCase() ? 30 : 0) - Math.abs(item.year - current.year) * 2 - (price > 0 ? Math.abs(Number(item.price) - price) / price * 15 : 0);
      return score(b) - score(a);
    }).slice(0, 3).map(item => this.present(item, false));
  }
  private async audit(action: string, id: string, actor: string, before: unknown, after: unknown) {
    await this.db.auditLog.create({ data: { actorId: actor, action, entityType: 'Vehicle', entityId: id, oldValues: before as Prisma.InputJsonValue, newValues: after as Prisma.InputJsonValue } });
  }
  async create(body: unknown, actor: string) {
    const data = vehicleData(body, true);
    const base = `${String(data.make)}-${String(data.model)}-${data.year}`.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 150);
    const item = await this.db.vehicle.create({ data: { ...data, slug: `${base}-${randomUUID().slice(0, 8)}`, createdById: actor } as Prisma.VehicleUncheckedCreateInput });
    await this.audit('vehicle.create', item.id, actor, {}, { id: item.id });
    return item;
  }
  async update(id: string, body: unknown, actor: string) {
    const before = await this.detail(id);
    const data = vehicleData(body, false);
    if (!Object.keys(data).length) throw new BadRequestException('No changes supplied');
    const item = await this.db.vehicle.update({ where: { id }, data: data as Prisma.VehicleUpdateInput });
    await this.audit('vehicle.update', id, actor, data, { updatedAt: item.updatedAt });
    void before;
    return item;
  }
  async status(id: string, input: unknown, actor: string) {
    const body = object(input);
    if (Object.keys(body).some(key => !['status', 'isPublished'].includes(key))) throw new BadRequestException('Unknown status field');
    const before = await this.detail(id);
    const status = body.status ?? before.status;
    if (!statuses.includes(status as VehicleStatus)) throw new BadRequestException('Invalid status');
    if (body.isPublished !== undefined && typeof body.isPublished !== 'boolean') throw new BadRequestException('isPublished must be boolean');
    const published = body.isPublished ?? before.isPublished;
    if (published && status !== VehicleStatus.AVAILABLE) throw new ConflictException('Only available vehicles may be published');
    if (published && !before.images.length) throw new ConflictException('Add at least one photo before publishing');
    const item = await this.db.vehicle.update({ where: { id }, data: { status: status as VehicleStatus, isPublished: published as boolean } });
    await this.audit('vehicle.status', id, actor, { status: before.status, isPublished: before.isPublished }, { status: item.status, isPublished: item.isPublished });
    return item;
  }
  async addImage(id: string, input: unknown, actor: string) {
    await this.detail(id);
    const body = object(input);
    if (Object.keys(body).some(key => !['url', 'cloudinaryPublicId'].includes(key))) throw new BadRequestException('Unknown image field');
    const url = string(body.url, 'url', 2048);
    if (!/^https:\/\//.test(url)) throw new BadRequestException('Image URL must use HTTPS');
    const cloudinaryPublicId = string(body.cloudinaryPublicId, 'cloudinaryPublicId');
    const max = await this.db.vehicleImage.aggregate({ where: { vehicleId: id }, _max: { sortOrder: true } });
    const image = await this.db.vehicleImage.create({ data: { vehicleId: id, url, cloudinaryPublicId, sortOrder: (max._max.sortOrder ?? -1) + 1 } });
    await this.audit('vehicle.image.add', id, actor, {}, { imageId: image.id });
    return image;
  }
  async uploadImage(id: string, file: { buffer: Buffer; size: number; mimetype: string } | undefined, actor: string) {
    await this.detail(id);
    if (!file?.buffer || file.size < 1 || file.size > 5 * 1024 * 1024) throw new BadRequestException('Upload one image smaller than 5 MB');
    const bytes = file.buffer;
    const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp = bytes.length > 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    const mime = jpeg ? 'image/jpeg' : png ? 'image/png' : webp ? 'image/webp' : null;
    if (!mime || file.mimetype !== mime) throw new BadRequestException('Upload a JPEG, PNG, or WebP image');
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const secret = process.env.CLOUDINARY_API_SECRET;
    if (!cloud || !apiKey || !secret || !/^[a-zA-Z0-9_-]+$/.test(cloud)) throw new ServiceUnavailableException('Vehicle image storage is not configured');
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(bytes)], { type: mime }), `vehicle.${mime.split('/')[1]}`);
    form.set('folder', 'boss-dealer/vehicles');
    let response: Response;
    try {
      response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${secret}`).toString('base64')}` }, body: form, signal: AbortSignal.timeout(20_000) });
    } catch { throw new ServiceUnavailableException('Image storage is temporarily unavailable'); }
    if (!response.ok) throw new ServiceUnavailableException('Image storage rejected upload');
    const result: unknown = await response.json().catch(() => null);
    if (!result || typeof result !== 'object' || !('secure_url' in result) || !('public_id' in result) || typeof result.secure_url !== 'string' || typeof result.public_id !== 'string' || !result.secure_url.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`) || !result.public_id.startsWith('boss-dealer/vehicles/')) throw new ServiceUnavailableException('Image storage returned an invalid response');
    return this.addImage(id, { url: result.secure_url, cloudinaryPublicId: result.public_id }, actor);
  }
  async uploadVideo(id: string, file: { buffer: Buffer; size: number; mimetype: string } | undefined, actor: string) {
    await this.detail(id);
    if (!file?.buffer || file.size < 1 || file.size > 30 * 1024 * 1024 || file.mimetype !== 'video/mp4' || file.buffer.toString('ascii', 4, 8) !== 'ftyp') throw new BadRequestException('Upload an MP4 video under 30 MB');
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const secret = process.env.CLOUDINARY_API_SECRET;
    if (!cloud || !apiKey || !secret || !/^[a-zA-Z0-9_-]+$/.test(cloud)) throw new ServiceUnavailableException('Vehicle video storage is not configured');
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(file.buffer)], { type: 'video/mp4' }), 'walkthrough.mp4');
    form.set('folder', 'boss-dealer/vehicle-videos');
    let response: Response;
    try {
      response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${secret}`).toString('base64')}` }, body: form, signal: AbortSignal.timeout(90_000) });
    } catch { throw new ServiceUnavailableException('Video storage is temporarily unavailable'); }
    if (!response.ok) throw new ServiceUnavailableException('Video storage rejected upload');
    const result: unknown = await response.json().catch(() => null);
    if (!result || typeof result !== 'object' || !('secure_url' in result) || !('public_id' in result) || typeof result.secure_url !== 'string' || typeof result.public_id !== 'string' || !result.secure_url.startsWith(`https://res.cloudinary.com/${cloud}/video/upload/`) || !result.public_id.startsWith('boss-dealer/vehicle-videos/')) throw new ServiceUnavailableException('Video storage returned an invalid response');
    const before = await this.db.vehicle.findUniqueOrThrow({ where: { id }, select: { videoPublicId: true } });
    const updated = await this.db.vehicle.update({ where: { id }, data: { videoUrl: result.secure_url, videoPublicId: result.public_id } });
    await this.audit('vehicle.video.upload', id, actor, { videoPublicId: before.videoPublicId }, { videoPublicId: result.public_id });
    return { videoUrl: updated.videoUrl, videoPublicId: updated.videoPublicId };
  }
  async removeVideo(id: string, actor: string) {
    const before = await this.detail(id);
    if (!before.videoUrl) throw new NotFoundException('Vehicle video not found');
    await this.db.vehicle.update({ where: { id }, data: { videoUrl: null, videoPublicId: null } });
    await this.audit('vehicle.video.remove', id, actor, { videoPublicId: before.videoPublicId }, {});
    return { deleted: true };
  }
  async orderImages(id: string, input: unknown, actor: string) {
    const body = object(input);
    if (Object.keys(body).length !== 1 || !Array.isArray(body.imageIds) || body.imageIds.some(value => typeof value !== 'string')) throw new BadRequestException('imageIds must be an array of image IDs');
    const before = await this.detail(id);
    const ids = body.imageIds as string[];
    if (ids.length !== before.images.length || new Set(ids).size !== ids.length || ids.some(imageId => !before.images.some(image => image.id === imageId))) throw new BadRequestException('Include each vehicle image exactly once');
    await this.db.$transaction(async tx => {
      for (const [index, image] of before.images.entries()) await tx.vehicleImage.update({ where: { id: image.id }, data: { sortOrder: -index - 1 } });
      for (const [index, imageId] of ids.entries()) await tx.vehicleImage.update({ where: { id: imageId }, data: { sortOrder: index } });
    });
    await this.audit('vehicle.image.order', id, actor, { imageIds: before.images.map(image => image.id) }, { imageIds: ids });
    return this.detail(id);
  }
  async deleteImage(id: string, imageId: string, actor: string) {
    const before = await this.detail(id);
    if (!before.images.some(image => image.id === imageId)) throw new NotFoundException('Image not found');
    if (before.isPublished && before.images.length === 1) throw new ConflictException('Unpublish before removing the last image');
    await this.db.vehicleImage.delete({ where: { id: imageId } });
    await this.audit('vehicle.image.delete', id, actor, { imageId }, {});
    return { deleted: true };
  }
}
