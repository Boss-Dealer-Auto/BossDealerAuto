import { StaffWorkController } from './staff-work.controller.js';
import { StaffWorkService } from './staff-work.service.js';
import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller.js';
import { LeadsService } from './leads.service.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { CustomersModule } from '../customers/customers.module.js';

@Module({ imports: [VehiclesModule, CustomersModule], controllers: [LeadsController, StaffWorkController], providers: [LeadsService, StaffWorkService] })
export class LeadsModule {}
