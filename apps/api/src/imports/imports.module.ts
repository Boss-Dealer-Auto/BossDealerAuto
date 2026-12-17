import { Module } from '@nestjs/common';
import { ImportsController } from './imports.controller.js';
import { ImportsService } from './imports.service.js';
import { CustomersModule } from '../customers/customers.module.js';

@Module({ imports: [CustomersModule], controllers: [ImportsController], providers: [ImportsService] })
export class ImportsModule {}
