import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller.js';
import { LeadsService } from './leads.service.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';

@Module({ imports: [VehiclesModule], controllers: [LeadsController], providers: [LeadsService] })
export class LeadsModule {}
