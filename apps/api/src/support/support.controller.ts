import { Body, Controller, Get, Header, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SupportService } from './support.service.js';

@ApiTags('Customer support')
@ApiBearerAuth('staff-session')
@Controller('admin/support')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @ApiOperation({ summary: 'Support totals and pending follow-up due counters (Africa/Lagos); support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('summary') summary(@Headers('authorization') header: string) { return this.support.summary(header); }

  @ApiOperation({ summary: 'Search registered customer accounts; support.read. Anonymous requests are not merged by name or email.' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @Header('Cache-Control', 'private, no-store')
  @Get('customers') customers(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.support.customers(header, query); }

  @ApiOperation({ summary: 'Customer contact and linked requests, cases and follow-ups; latest 20 per type; support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('customers/:id') profile(@Headers('authorization') header: string, @Param('id') id: string) { return this.support.profile(header, id); }

  @ApiOperation({ summary: 'Won buyer enquiries and delivered imports eligible for after-sales support; support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('customers/:id/completed-sales') completed(@Headers('authorization') header: string, @Param('id') id: string) { return this.support.completedSales(header, id); }

  @ApiOperation({ summary: 'Eligible active support owners; support.read' })
  @Get('owners') owners(@Headers('authorization') header: string) { return this.support.owners(header); }

  @ApiOperation({ summary: 'Paginated cases; filters: search, status, category (including AFTER_SALES), customerId; support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('cases') cases(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.support.cases(header, query); }

  @ApiOperation({ summary: 'Case details and latest 50 internal audit entries; support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('cases/:id') detail(@Headers('authorization') header: string, @Param('id') id: string) { return this.support.caseDetail(header, id); }

  @ApiOperation({ summary: 'Create case or after-sales request; support.manage. Non-GENERAL cases require a matching won lead or delivered import.' })
  @ApiBody({ schema: { type: 'object', required: ['customerId', 'subject', 'description'], properties: { customerId: { type: 'string', format: 'uuid' }, subject: { type: 'string', maxLength: 240 }, description: { type: 'string', maxLength: 5000 }, category: { enum: ['GENERAL', 'SERVICE', 'WARRANTY', 'HANDOVER'] }, priority: { enum: ['LOW', 'NORMAL', 'HIGH', 'URGENT'] }, ownerId: { type: 'string', nullable: true }, leadId: { type: 'string', format: 'uuid' }, importRequestId: { type: 'string', format: 'uuid' } } } })
  @Post('cases') create(@Headers('authorization') header: string, @Body() body: unknown) { return this.support.createCase(header, body); }

  @ApiOperation({ summary: 'Update case status, priority, owner or add internal note; support.manage; 409 on stale version' })
  @ApiBody({ schema: { type: 'object', required: ['expectedUpdatedAt', 'note'], properties: { expectedUpdatedAt: { type: 'string', format: 'date-time' }, note: { type: 'string', maxLength: 5000 }, status: { enum: ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'] }, priority: { enum: ['LOW', 'NORMAL', 'HIGH', 'URGENT'] }, ownerId: { type: 'string', nullable: true } } } })
  @Patch('cases/:id') update(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.support.updateCase(header, id, body); }

  @ApiOperation({ summary: 'Paginated follow-ups; filters: search, status, customerId, due=TODAY|OVERDUE|UPCOMING; support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('follow-ups') followUps(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.support.followUps(header, query); }

  @ApiOperation({ summary: 'Follow-up details and latest 50 internal history entries; support.read' })
  @Header('Cache-Control', 'private, no-store')
  @Get('follow-ups/:id') followUpDetail(@Headers('authorization') header: string, @Param('id') id: string) { return this.support.followUpDetail(header, id); }

  @ApiOperation({ summary: 'Schedule a customer follow-up, optionally linked to their support case; support.manage' })
  @ApiBody({ schema: { type: 'object', required: ['customerId', 'title', 'dueAt'], properties: { customerId: { type: 'string', format: 'uuid' }, title: { type: 'string', maxLength: 240 }, notes: { type: 'string', maxLength: 5000 }, dueAt: { type: 'string', format: 'date-time' }, ownerId: { type: 'string', nullable: true }, caseId: { type: 'string', format: 'uuid' } } } })
  @Post('follow-ups') createFollowUp(@Headers('authorization') header: string, @Body() body: unknown) { return this.support.createFollowUp(header, body); }

  @ApiOperation({ summary: 'Reschedule, reassign, complete or cancel a follow-up with a note; support.manage; 409 on stale version' })
  @ApiBody({ schema: { type: 'object', required: ['expectedUpdatedAt', 'note'], properties: { expectedUpdatedAt: { type: 'string', format: 'date-time' }, note: { type: 'string', maxLength: 5000 }, status: { enum: ['PENDING', 'COMPLETED', 'CANCELLED'] }, dueAt: { type: 'string', format: 'date-time' }, ownerId: { type: 'string', nullable: true } } } })
  @Patch('follow-ups/:id') updateFollowUp(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.support.updateFollowUp(header, id, body); }
}
