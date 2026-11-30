import { Body, Controller, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ImportsService } from './imports.service.js';

const statuses = ['SUBMITTED', 'UNDER_REVIEW', 'SOURCING', 'VEHICLE_FOUND', 'CUSTOMER_APPROVAL', 'PAYMENT_PURCHASE', 'SHIPPING', 'CLEARING', 'READY_FOR_COLLECTION', 'DELIVERED'];

@ApiTags('Import operations')
@ApiBearerAuth('staff-session')
@Controller('admin/import-requests')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @ApiOperation({ summary: 'Paginated import requests (import_requests.read)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: statuses })
  @Get() list(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.imports.list(header, query); }

  @ApiOperation({ summary: 'Import request counts by status (import_requests.read)' })
  @Get('summary') summary(@Headers('authorization') header: string) { return this.imports.summary(header); }

  @ApiOperation({ summary: 'Eligible active import staff (import_requests.manage)' })
  @Get('eligible-staff') eligibleStaff(@Headers('authorization') header: string) { return this.imports.eligibleStaff(header); }

  @ApiOperation({ summary: 'Request details and chronological status history (import_requests.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Get(':id') detail(@Headers('authorization') header: string, @Param('id') id: string) { return this.imports.detail(header, id); }

  @ApiOperation({ summary: 'Assign or reassign request owner, with an audit history (import_requests.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['staffId', 'note'], additionalProperties: false, properties: { staffId: { type: 'string', format: 'uuid' }, note: { type: 'string', minLength: 3, maxLength: 2000, example: 'Handing over to the import desk.' }, expectedOwnerId: { type: 'string', format: 'uuid', nullable: true, description: 'Current owner ID, or null for an unassigned request. Prevents overwriting a concurrent assignment.' } } } })
  @Post(':id/assign') assign(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.imports.assign(header, id, body); }

  @ApiOperation({ summary: 'Advance import status with an internal note (import_requests.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['status'], additionalProperties: false, properties: { status: { type: 'string', enum: statuses }, note: { type: 'string', maxLength: 5000, example: 'Vehicle sourced; awaiting customer approval.' } } } })
  @Patch(':id/status') status(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.imports.status(header, id, body); }
}
