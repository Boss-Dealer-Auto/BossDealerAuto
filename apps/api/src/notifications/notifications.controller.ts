import { Controller, Get, Post, Headers, Param } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { CustomersService } from '../customers/customers.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
@Controller()
export class NotificationsController {
 constructor(private readonly notifications: NotificationsService, private readonly customers: CustomersService, private readonly auth: AdminAuthService) {}
 @Get('customer/inbox') async customer(@Headers('authorization') header: string) { const {customer}=await this.customers.session(header); return this.notifications.list('customer',customer.email); }
 @Post('customer/inbox/:id/read') async customerRead(@Headers('authorization') header: string,@Param('id') id: string) { const {customer}=await this.customers.session(header); return this.notifications.read('customer',customer.email,id); }
 @Get('admin/inbox') async staff(@Headers('authorization') header: string) { const {adminUser}=await this.auth.session(header); return this.notifications.list('staff',adminUser.email); }
 @Post('admin/inbox/:id/read') async staffRead(@Headers('authorization') header: string,@Param('id') id: string) { const {adminUser}=await this.auth.session(header); return this.notifications.read('staff',adminUser.email,id); }
}
