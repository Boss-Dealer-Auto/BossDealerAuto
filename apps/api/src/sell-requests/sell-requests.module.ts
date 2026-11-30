import { Module } from '@nestjs/common';
import { SellRequestsController } from './sell-requests.controller.js';
import { SellRequestsService } from './sell-requests.service.js';

@Module({ controllers: [SellRequestsController], providers: [SellRequestsService] })
export class SellRequestsModule {}
