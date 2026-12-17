import { NotificationsController } from './notifications/notifications.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';
import { VehiclesModule } from './vehicles/vehicles.module.js';
import { LeadsModule } from './leads/leads.module.js';
import { AdminModule } from './admin/admin.module.js';
import { ImportsModule } from './imports/imports.module.js';
import { SellRequestsModule } from './sell-requests/sell-requests.module.js';
import { BlogModule } from './blog/blog.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { SupportModule } from './support/support.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    VehiclesModule,
    LeadsModule,
    AdminModule,
    ImportsModule,
    SellRequestsModule,
    BlogModule,
    SettingsModule,
    ReportsModule,
    CustomersModule,
    DashboardModule,
    SupportModule,
  ],
  controllers: [AppController, NotificationsController],
  providers: [AppService, NotificationsService],
})
export class AppModule {}
