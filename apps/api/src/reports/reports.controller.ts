import { Controller, Get, Headers, Param, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ReportsService } from './reports.service.js';

@ApiTags('Reports & analytics')
@ApiBearerAuth('staff-session')
@Controller('admin/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @ApiOperation({ summary: 'Current record totals and reporting-period daily creation counts (Super Admin)' })
  @ApiQuery({ name: 'from', required: false, example: '2026-11-01', description: 'Inclusive UTC date, defaults to 29 days before today' })
  @ApiQuery({ name: 'to', required: false, example: '2026-11-30', description: 'Inclusive UTC date, defaults to today; range at most 366 days' })
  @Get('overview') overview(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.reports.overview(header, query); }

  @ApiOperation({ summary: 'Current status counts and daily created vehicles in selected period (Super Admin)' })
  @Get('inventory') inventory(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.reports.section(header, 'inventory', query); }

  @ApiOperation({ summary: 'Current lead statuses and daily lead submissions in selected period (Super Admin)' })
  @Get('leads') leads(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.reports.section(header, 'leads', query); }

  @ApiOperation({ summary: 'Current import milestone counts and daily submitted requests in selected period (Super Admin)' })
  @Get('imports') imports(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.reports.section(header, 'imports', query); }

  @ApiOperation({ summary: 'Download aggregate daily CSV without customer data (Super Admin)' })
  @ApiParam({ name: 'section', enum: ['inventory', 'leads', 'imports'] })
  @ApiProduces('text/csv')
  @Get('exports/:section.csv') async csv(@Headers('authorization') header: string, @Param('section') section: string, @Query() query: Record<string, string>, @Res() response: Response) {
    const { filename, data } = await this.reports.csv(header, section, query);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(data);
  }
}
