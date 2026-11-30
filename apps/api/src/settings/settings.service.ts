import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const key = 'business.profile';
type BusinessProfile = { businessName: string | null; supportEmail: string | null; contactPhone: string | null; officeAddress: string | null; businessHours: string | null; websiteUrl: string | null; socialLinks: string[] };
const empty: BusinessProfile = { businessName: null, supportEmail: null, contactPhone: null, officeAddress: null, businessHours: null, websiteUrl: null, socialLinks: [] };
const limits: Record<Exclude<keyof BusinessProfile, 'socialLinks'>, number> = { businessName: 180, supportEmail: 254, contactPhone: 40, officeAddress: 500, businessHours: 500, websiteUrl: 2000 };

function safeProfile(value: unknown): BusinessProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...empty };
  const record = value as Record<string, unknown>;
  return {
    businessName: typeof record.businessName === 'string' ? record.businessName : null,
    supportEmail: typeof record.supportEmail === 'string' ? record.supportEmail : null,
    contactPhone: typeof record.contactPhone === 'string' ? record.contactPhone : null,
    officeAddress: typeof record.officeAddress === 'string' ? record.officeAddress : null,
    businessHours: typeof record.businessHours === 'string' ? record.businessHours : null,
    websiteUrl: typeof record.websiteUrl === 'string' ? record.websiteUrl : null,
    socialLinks: Array.isArray(record.socialLinks) ? record.socialLinks.filter((link): link is string => typeof link === 'string') : [],
  };
}
function httpsUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password; }
  catch { return false; }
}
function parseUpdate(input: unknown): Partial<BusinessProfile> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Expected a JSON object');
  const body = input as Record<string, unknown>;
  if (!Object.keys(body).length || Object.keys(body).some(field => !(field in empty))) throw new BadRequestException('Invalid business profile fields');
  const update: Partial<BusinessProfile> = {};
  for (const [field, max] of Object.entries(limits) as [Exclude<keyof BusinessProfile, 'socialLinks'>, number][]) {
    if (!(field in body)) continue;
    const value = body[field];
    if (value !== null && (typeof value !== 'string' || !value.trim() || value.trim().length > max)) throw new BadRequestException(`Invalid ${field}`);
    update[field] = value === null ? null : (value as string).trim();
  }
  if (update.supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(update.supportEmail)) throw new BadRequestException('Invalid support email');
  if (update.contactPhone && !/^\+?[0-9][0-9 ()-]{5,38}$/.test(update.contactPhone)) throw new BadRequestException('Invalid contact phone');
  if (update.websiteUrl && !httpsUrl(update.websiteUrl)) throw new BadRequestException('Website must use HTTPS');
  if ('socialLinks' in body) {
    const value = body.socialLinks;
    if (value !== null && (!Array.isArray(value) || value.length > 8 || value.some(link => typeof link !== 'string' || link.length > 2000 || !httpsUrl(link)))) throw new BadRequestException('Social links must be HTTPS URLs (maximum eight)');
    update.socialLinks = value === null ? [] : value as string[];
  }
  return update;
}

@Injectable()
export class SettingsService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService) {}

  async overview(header: string) {
    await this.auth.require(header, 'settings.read');
    const business = await this.db.platformSetting.findUnique({ where: { key }, select: { updatedAt: true } });
    return { business: { configured: !!business, updatedAt: business?.updatedAt ?? null }, imports: { configured: false, operational: false } };
  }
  async business(header: string) {
    await this.auth.require(header, 'settings.read');
    const setting = await this.db.platformSetting.findUnique({ where: { key } });
    return { ...safeProfile(setting?.value), configured: !!setting, updatedAt: setting?.updatedAt ?? null };
  }
  async imports(header: string) {
    await this.auth.require(header, 'settings.read');
    return { configured: false, operational: false, newRequestRouting: null, assignmentPolicy: null, customerNotifications: null, firstResponseTargetHours: null, followUpIntervalHours: null, escalationRules: null };
  }
  async updateBusiness(header: string, input: unknown) {
    const actorId = await this.auth.superAdmin(header);
    const changes = parseUpdate(input);
    return this.db.$transaction(async tx => {
      const before = await tx.platformSetting.findUnique({ where: { key } });
      const previous = safeProfile(before?.value);
      const next = { ...previous, ...changes };
      if (before) {
        const changed = await tx.platformSetting.updateMany({ where: { key, updatedAt: before.updatedAt }, data: { value: next as Prisma.InputJsonObject, updatedById: actorId } });
        if (!changed.count) throw new ConflictException('Settings changed; reload and retry');
      } else {
        await tx.platformSetting.create({ data: { key, value: next as Prisma.InputJsonObject, updatedById: actorId } });
      }
      await tx.auditLog.create({ data: { actorId, action: 'settings.business.update', entityType: 'PlatformSetting', entityId: key, oldValues: previous, newValues: next } });
      const saved = await tx.platformSetting.findUniqueOrThrow({ where: { key }, select: { updatedAt: true } });
      return { ...next, configured: true, updatedAt: saved.updatedAt };
    });
  }
  async history(header: string, query: Record<string, string>) {
    await this.auth.superAdmin(header);
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    const where = { entityType: 'PlatformSetting', entityId: key };
    const [items, total] = await this.db.$transaction([
      this.db.auditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, include: { actor: { select: { id: true, fullName: true } } } }),
      this.db.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
}
