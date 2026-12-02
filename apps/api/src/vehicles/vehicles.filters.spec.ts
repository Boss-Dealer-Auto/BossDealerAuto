import { describe, expect, it, vi } from 'vitest';
import { VehiclesService } from './vehicles.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';

const vehicle = { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn(), findUnique: vi.fn(), count: vi.fn().mockResolvedValue(0) };
const db = { vehicle, $transaction: vi.fn(async (calls: Promise<unknown>[]) => Promise.all(calls)) } as unknown as PrismaService;
const service = new VehiclesService(db, {} as AdminAuthService);

describe('public vehicle filters', () => {
  it('rejects invalid ranges and sort before querying', async () => {
    await expect(service.list({ minPrice: '500', maxPrice: '100' }, false)).rejects.toThrow('minPrice must not exceed maxPrice');
    await expect(service.list({ minYear: '2025', maxYear: '2020' }, false)).rejects.toThrow('minYear must not exceed maxYear');
    await expect(service.list({ sort: 'random' }, false)).rejects.toThrow('Invalid sort');
  });

  it('combines filters with public eligibility and stable price sorting', async () => {
    await service.list({ minPrice: '1000000', maxPrice: '5000000', minYear: '2018', condition: 'Used', transmission: 'Automatic', sort: 'price_asc' }, false);
    expect(vehicle.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: 'AVAILABLE', isPublished: true, price: { gte: '1000000', lte: '5000000' }, year: { gte: 2018 }, condition: { equals: 'Used', mode: 'insensitive' }, transmission: { equals: 'Automatic', mode: 'insensitive' } }),
      orderBy: [{ price: 'asc' }, { id: 'asc' }],
    }));
  });

  it('excludes the current listing and prioritizes matching makes in similar vehicles', async () => {
    vehicle.findFirst.mockResolvedValueOnce({ id: 'current', make: 'Toyota', model: 'Camry', year: 2020, price: '20000000' });
    vehicle.findMany.mockResolvedValueOnce([{ id: 'matching', make: 'Toyota', model: 'Corolla', year: 2019, price: '21000000', vin: null, createdById: null, videoPublicId: 'private-id' }]);
    vehicle.findMany.mockResolvedValueOnce([{ id: 'other', make: 'Honda', model: 'Civic', year: 2020, price: '20000000', vin: null, createdById: null, videoPublicId: null }]);
    const result = await service.publicSimilar('toyota-camry');
    expect(result.map(item => item.id)).toEqual(['matching', 'other']);
    expect(result[0]).not.toHaveProperty('videoPublicId');
    expect(vehicle.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: { not: 'current' }, make: { equals: 'Toyota', mode: 'insensitive' }, status: 'AVAILABLE', isPublished: true }) }));
  });

  it('rejects unsupported equipment categories before saving a vehicle', async () => {
    await expect(service.create({ make: 'Toyota', model: 'Camry', year: 2021, price: '12000000', featureGroups: { invented: ['Warranty included'] } }, 'staff')).rejects.toThrow('Invalid feature groups');
  });

  it('rejects an invalid video before contacting media storage', async () => {
    vehicle.findUnique.mockResolvedValueOnce({ id: 'vehicle-id', images: [] });
    await expect(service.uploadVideo('00000000-0000-4000-8000-000000000000', { buffer: Buffer.from('not an mp4'), size: 10, mimetype: 'video/mp4' }, 'staff')).rejects.toThrow('Upload an MP4 video under 30 MB');
  });
});
