import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';
import { CustomerUpdateMailService } from './customer-update-mail.service.js';
@Module({ controllers: [CustomersController], providers: [CustomersService, CustomerUpdateMailService], exports: [CustomersService, CustomerUpdateMailService] })
export class CustomersModule {}
