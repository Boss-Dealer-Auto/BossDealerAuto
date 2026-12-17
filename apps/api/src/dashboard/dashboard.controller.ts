import { Controller, Get, Header, Headers } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service.js';

@ApiTags('Staff dashboard')
@ApiBearerAuth('staff-session')
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @ApiOperation({ summary: 'Super Admin business dashboard: totals, operational pipeline, attention counts, team totals and 30 UTC days of submissions', description: 'Requires the super_admin role. Current-state totals cover all time; activity counts creation dates and is not a history of stage transitions.' })
  @Header('Cache-Control', 'private, no-store')
  @Get('super-admin') superAdmin(@Headers('authorization') header: string) { return this.dashboard.superAdmin(header); }

  @ApiOperation({ summary: 'Content dashboard: draft, published and archived article counts plus five most recently updated posts', description: 'Requires blog.read. Does not expose customer requests, staff totals or business metrics.' })
  @Header('Cache-Control', 'private, no-store')
  @Get('content') content(@Headers('authorization') header: string) { return this.dashboard.content(header); }

  @ApiOperation({ summary: 'Sales and operations dashboard: current metrics, work queue and five latest open buyer leads', description: 'Requires vehicles.read, leads.read, sell_requests.read and import_requests.read. Counts cover all records visible to the operations team. Excludes rejected/completed seller requests, delivered imports, and won/lost leads from the attention list.' })
  @Header('Cache-Control', 'private, no-store')
  @Get('staff') staff(@Headers('authorization') header: string) { return this.dashboard.staff(header); }
}
