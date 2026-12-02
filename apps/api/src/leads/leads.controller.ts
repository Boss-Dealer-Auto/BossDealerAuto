import { Body, Controller, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { LeadsService } from './leads.service.js';

const stages = ['NEW', 'CONTACTED', 'NEGOTIATING', 'WON', 'LOST'];

@ApiTags('Leads')
@Controller()
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @ApiOperation({ summary: 'Submit buyer interest in a published available vehicle' })
  @ApiBody({ schema: { type: 'object', required: ['vehicleId', 'fullName', 'phone'], additionalProperties: false, properties: { vehicleId: { type: 'string', format: 'uuid' }, fullName: { type: 'string', example: 'Ada Okafor' }, phone: { type: 'string', example: '+2348012345678' }, email: { type: 'string', format: 'email' }, message: { type: 'string' } } } })
  @Post('leads') submit(@Body() body: unknown, @Headers('authorization') header: string) { return this.leads.submit(body, header); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'List and filter leads (leads.read)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: stages })
  @ApiQuery({ name: 'vehicleId', required: false, type: String })
  @Get('admin/leads') async list(@Headers('authorization') token: string, @Query() query: Record<string, string>) {
    await this.leads.authorize(token, 'leads.read');
    return this.leads.list(query);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Lead counts by stage (leads.read)' })
  @Get('admin/leads/summary') async summary(@Headers('authorization') token: string) {
    await this.leads.authorize(token, 'leads.read');
    return this.leads.summary();
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Lead, linked vehicle, and chronological activity (leads.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Get('admin/leads/:id') async detail(@Headers('authorization') token: string, @Param('id') id: string) {
    await this.leads.authorize(token, 'leads.read');
    return this.leads.detail(id);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Update pipeline stage (leads.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['status'], additionalProperties: false, properties: { status: { type: 'string', enum: stages } } } })
  @Patch('admin/leads/:id/status') async status(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.leads.authorize(token, 'leads.manage');
    return this.leads.updateStatus(id, body, actor);
  }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Add an internal follow-up note (leads.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['note'], additionalProperties: false, properties: { note: { type: 'string', maxLength: 5000 } } } })
  @Post('admin/leads/:id/notes') async note(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.leads.authorize(token, 'leads.manage');
    return this.leads.addNote(id, body, actor);
  }
}
