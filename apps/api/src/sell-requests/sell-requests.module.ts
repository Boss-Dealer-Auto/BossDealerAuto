import { Module } from '@nestjs/common';
import { SellRequestsController } from './sell-requests.controller.js';
import { SellRequestsService } from './sell-requests.service.js';
import { CustomersModule } from '../customers/customers.module.js';

@Module({ imports: [CustomersModule], controllers: [SellRequestsController], providers: [SellRequestsService] })
export class SellRequestsModule {}
