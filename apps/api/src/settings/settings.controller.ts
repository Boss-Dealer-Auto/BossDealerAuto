import { Body, Controller, Get, Headers, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service.js';

const businessFields = { businessName: { type: 'string', nullable: true, maxLength: 180 }, supportEmail: { type: 'string', format: 'email', nullable: true }, contactPhone: { type: 'string', nullable: true }, officeAddress: { type: 'string', nullable: true }, businessHours: { type: 'string', nullable: true }, websiteUrl: { type: 'string', format: 'uri', nullable: true }, socialLinks: { type: 'array', items: { type: 'string', format: 'uri' }, nullable: true } } as const;

@ApiTags('Platform settings')
@ApiBearerAuth('staff-session')
@Controller('admin/settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @ApiOperation({ summary: 'Settings overview, configured sections only (settings.read)' })
  @Get() overview(@Headers('authorization') header: string) { return this.settings.overview(header); }

  @ApiOperation({ summary: 'Saved internal business profile (settings.read)' })
  @Get('business') business(@Headers('authorization') header: string) { return this.settings.business(header); }

  @ApiOperation({ summary: 'Update internal business profile (Super Admin)' })
  @ApiBody({ schema: { type: 'object', additionalProperties: false, properties: businessFields, example: { businessName: 'Boss Dealer Autos', supportEmail: 'support@example.com', contactPhone: '+2348012345678', businessHours: 'Monday–Friday, 9am–5pm' } } })
  @Patch('business') updateBusiness(@Headers('authorization') header: string, @Body() body: unknown) { return this.settings.updateBusiness(header, body); }

  @ApiOperation({ summary: 'Current import operations configuration state (settings.read)' })
  @Get('imports') imports(@Headers('authorization') header: string) { return this.settings.imports(header); }

  @ApiOperation({ summary: 'Administrative changes to platform settings (Super Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @Get('history') history(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.settings.history(header, query); }
}

@ApiTags('Public contact')
@Controller()
export class PublicContactController {
  constructor(private readonly settings: SettingsService) {}

  @ApiOperation({ summary: 'Public business contact and opening information configured in Settings' })
  @Get('contact') contact() { return this.settings.publicContact(); }

  @ApiOperation({ summary: 'Send a general customer message to the configured support inbox' })
  @ApiBody({ schema: { type: 'object', required: ['fullName', 'email', 'topic', 'message'], properties: { fullName: { type: 'string', maxLength: 180 }, email: { type: 'string', format: 'email' }, phone: { type: 'string', maxLength: 40 }, topic: { type: 'string', enum: ['General question', 'Buying a car', 'Selling a car', 'Importing a car', 'An existing request'] }, message: { type: 'string', maxLength: 2000 }, website: { type: 'string', description: 'Leave empty; spam trap' } } } })
  @Post('contact/messages') message(@Body() body: unknown) { return this.settings.sendContactMessage(body); }
}
