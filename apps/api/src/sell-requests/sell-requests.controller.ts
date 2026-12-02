import { Body, Controller, Get, Headers, Param, Patch, Post, Query, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SellRequestsService } from './sell-requests.service.js';
import type { Request } from 'express';

const stages = ['SUBMITTED', 'UNDER_REVIEW', 'INSPECTION_REQUIRED', 'OFFER_MADE', 'ACCEPTED', 'REJECTED', 'COMPLETED'];

@ApiTags('Seller requests')
@Controller()
export class SellRequestsController {
  constructor(private readonly service: SellRequestsService) {}

  @ApiOperation({ summary: 'Public seller vehicle submission (rate limited)' })
  @ApiBody({ schema: { type: 'object', required: ['sellerName', 'sellerPhone', 'make', 'model', 'year', 'isRegisteredOwner'], additionalProperties: false, properties: { sellerName: { type: 'string', example: 'Ada Okafor' }, sellerPhone: { type: 'string', example: '+2348012345678' }, sellerEmail: { type: 'string', format: 'email' }, sellerLocation: { type: 'string' }, make: { type: 'string' }, model: { type: 'string' }, trim: { type: 'string' }, year: { type: 'integer' }, mileage: { type: 'integer' }, transmission: { type: 'string' }, fuelType: { type: 'string' }, colour: { type: 'string' }, condition: { type: 'string' }, isRegisteredOwner: { type: 'boolean' }, ownerRelationship: { type: 'string' }, expectedPrice: { type: 'string', example: '12000000.00' }, description: { type: 'string' }, availableDocumentCodes: { type: 'array', items: { type: 'string', example: 'registration' } } } } })
  @Post('sell-requests') submit(@Body() body: unknown, @Headers('authorization') header: string, @Req() request: Request) { return this.service.submit(body, request.ip ?? 'unknown', header); }

  @ApiOperation({ summary: 'Check seller request progress with reference and seller phone' })
  @Get('sell-requests/:reference/status') publicStatus(@Param('reference') reference: string, @Headers('x-seller-phone') phone: string, @Req() request: Request) { return this.service.publicStatus(reference, phone, request.ip ?? 'unknown'); }

  @ApiOperation({ summary: 'Public seller photo upload for a submitted request; requires matching seller phone, max 8 photos' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } }))
  @Post('sell-requests/:reference/images') uploadPhoto(@Param('reference') reference: string, @Headers('x-seller-phone') phone: string, @UploadedFile() file: { buffer: Buffer; size: number; mimetype: string } | undefined, @Req() request: Request) {
    return this.service.uploadPhoto(reference, phone, file, request.ip ?? 'unknown');
  }

  @ApiOperation({ summary: 'Paginated seller intake queue (sell_requests.read)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: stages })
  @ApiBearerAuth('staff-session')
  @Get('admin/sell-requests') list(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.service.list(header, query); }

  @ApiOperation({ summary: 'Request counts by stage (sell_requests.read)' })
  @ApiBearerAuth('staff-session')
  @Get('admin/sell-requests/summary') summary(@Headers('authorization') header: string) { return this.service.summary(header); }

  @ApiOperation({ summary: 'Seller, vehicle, image references, document availability, and review history (sell_requests.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBearerAuth('staff-session')
  @Get('admin/sell-requests/:id') detail(@Headers('authorization') header: string, @Param('id') id: string) { return this.service.detail(header, id); }

  @ApiOperation({ summary: 'Move seller review to an allowed stage (sell_requests.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['status', 'note'], additionalProperties: false, properties: { status: { type: 'string', enum: stages }, note: { type: 'string', minLength: 3, maxLength: 5000 }, offerPrice: { type: 'string', example: '12500000.00', description: 'Required when moving to OFFER_MADE; amount in NGN.' } } } })
  @ApiBearerAuth('staff-session')
  @Patch('admin/sell-requests/:id/status') status(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.service.status(header, id, body); }

  @ApiOperation({ summary: 'Add an internal review note (sell_requests.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['note'], additionalProperties: false, properties: { note: { type: 'string', minLength: 3, maxLength: 5000 } } } })
  @ApiBearerAuth('staff-session')
  @Post('admin/sell-requests/:id/notes') note(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.service.note(header, id, body); }
}
