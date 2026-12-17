import type { CustomersService } from '../customers/customers.service.js';
import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LeadsService } from './leads.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { VehiclesService } from '../vehicles/vehicles.service.js';
import type { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';

describe('LeadsService', () => {
  const vehicleId = '11111111-1111-4111-8111-111111111111';
  function setup(found: boolean) {
    const create = vi.fn().mockResolvedValue({ id: 'lead-id', status: 'NEW', createdAt: new Date('2026-01-01') });
    const db = { vehicle: { findFirst: vi.fn().mockResolvedValue(found ? { id: vehicleId } : null) }, lead: { create } };
    return { service: new LeadsService(db as unknown as PrismaService, {} as VehiclesService, { session: vi.fn() } as unknown as CustomersService, { status: vi.fn(), submitted: vi.fn() } as unknown as CustomerUpdateMailService), db, create };
  }

  it('only submits interest for a published available vehicle and returns no contact details', async () => {
    const { service, db, create } = setup(true);
    const result = await service.submit({ vehicleId, fullName: 'Ada Okafor', phone: '+2348012345678', message: 'Please call me' });
    expect(db.vehicle.findFirst).toHaveBeenCalledWith({ where: { id: vehicleId, status: 'AVAILABLE', isPublished: true }, select: { id: true } });
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ vehicleId, fullName: 'Ada Okafor', source: 'vehicle_enquiry' }) });
    expect(result).toEqual({ id: 'lead-id', status: 'NEW', createdAt: expect.any(Date) });
  });

  it('rejects an unpublished or unavailable vehicle without creating a lead', async () => {
    const { service, create } = setup(false);
    await expect(service.submit({ vehicleId, fullName: 'Ada Okafor', phone: '+2348012345678' })).rejects.toThrow(NotFoundException);
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects client-controlled lead stage and source', async () => {
    const { service, create } = setup(true);
    await expect(service.submit({ vehicleId, fullName: 'Ada Okafor', phone: '+2348012345678', status: 'WON' })).rejects.toThrow(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });
});

