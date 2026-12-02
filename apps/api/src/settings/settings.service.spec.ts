import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { SettingsService } from './settings.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';

const actor = '11111111-1111-4111-8111-111111111111';
function setup(existing: object | null = null) {
  const tx = { platformSetting: { findUnique: vi.fn().mockResolvedValue(existing), findUniqueOrThrow: vi.fn().mockResolvedValue({ updatedAt: new Date() }), create: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) }, auditLog: { create: vi.fn() } };
  const db = { ...tx, $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  const auth = { require: vi.fn().mockResolvedValue(actor), superAdmin: vi.fn().mockResolvedValue(actor) };
  return { service: new SettingsService(db as unknown as PrismaService, auth as unknown as AdminAuthService), tx, auth };
}

describe('platform settings', () => {
  it('publishes configured contact methods while filtering unsafe legacy links', async () => {
    const { service } = setup({ value: { businessName: 'Boss Dealer Autos', contactPhone: '+2348012345678', supportEmail: 'help@example.com', officeAddress: 'Lagos', businessHours: 'Monday to Friday', socialLinks: ['https://instagram.com/bossdealer', 'javascript:alert(1)'], websiteUrl: 'http://unsafe.example' } });
    await expect(service.publicContact()).resolves.toEqual({ businessName: 'Boss Dealer Autos', contactPhone: '+2348012345678', supportEmail: 'help@example.com', officeAddress: 'Lagos', businessHours: 'Monday to Friday', socialLinks: ['https://instagram.com/bossdealer'], websiteUrl: null });
  });
  it('allows Super Admin to save validated business profile and audit changes', async () => {
    const { service, tx, auth } = setup();
    await service.updateBusiness('Bearer session', { businessName: 'Boss Dealer Autos', supportEmail: 'help@example.com' });
    expect(auth.superAdmin).toHaveBeenCalledWith('Bearer session');
    expect(tx.platformSetting.create).toHaveBeenCalledWith({ data: expect.objectContaining({ key: 'business.profile', updatedById: actor }) });
    expect(tx.auditLog.create).toHaveBeenCalledOnce();
  });
  it('rejects arbitrary keys and insecure URLs before writing', async () => {
    const { service, tx } = setup();
    await expect(service.updateBusiness('Bearer session', { redirectCustomersTo: 'https://example.com' })).rejects.toThrow(BadRequestException);
    await expect(service.updateBusiness('Bearer session', { websiteUrl: 'http://example.com' })).rejects.toThrow(BadRequestException);
    expect(tx.platformSetting.create).not.toHaveBeenCalled();
  });
  it('does not audit a conflicting update', async () => {
    const { service, tx } = setup({ value: { businessName: 'Prior' }, updatedAt: new Date() });
    tx.platformSetting.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.updateBusiness('Bearer session', { businessName: 'New' })).rejects.toThrow(ConflictException);
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
  it('prevents staff without Super Admin access from changing settings', async () => {
    const { service, tx, auth } = setup();
    auth.superAdmin.mockRejectedValue(new ForbiddenException());
    await expect(service.updateBusiness('Bearer session', { businessName: 'New' })).rejects.toThrow(ForbiddenException);
    expect(tx.platformSetting.create).not.toHaveBeenCalled();
  });
  it('returns an unconfigured import policy rather than invented defaults', async () => {
    const { service } = setup();
    await expect(service.imports('Bearer session')).resolves.toMatchObject({ configured: false, operational: false, customerNotifications: null, firstResponseTargetHours: null });
  });
});
