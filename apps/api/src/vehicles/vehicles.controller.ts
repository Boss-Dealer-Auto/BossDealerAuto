import { Body, Controller, Get, Headers, Param, Patch, Post, Delete, Query } from '@nestjs/common';
import { VehiclesService } from './vehicles.service.js';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { imageSchema, vehicleInputSchema } from './vehicles.openapi.js';

@ApiTags('Vehicle inventory')
@Controller()
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @ApiOperation({ summary: 'Browse published available vehicles' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'make', required: false, type: String })
  @ApiQuery({ name: 'location', required: false, type: String })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @Get('vehicles') publicList(@Query() query: Record<string, string>) { return this.vehicles.list(query, false); }
  @ApiOperation({ summary: 'View a published available vehicle by slug' })
  @ApiParam({ name: 'slug', type: String })
  @Get('vehicles/:slug') publicDetail(@Param('slug') slug: string) { return this.vehicles.publicDetail(slug); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'List all inventory records (vehicles.read)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'AVAILABLE', 'RESERVED', 'SOLD', 'ARCHIVED'] })
  @ApiQuery({ name: 'make', required: false, type: String })
  @ApiQuery({ name: 'location', required: false, type: String })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @Get('admin/vehicles') async adminList(@Headers('authorization') token: string, @Query() query: Record<string, string>) {
    await this.vehicles.authorize(token, 'vehicles.read');
    return this.vehicles.list(query, true);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Get inventory counts by status (vehicles.read)' })
  @Get('admin/vehicles/summary') async summary(@Headers('authorization') token: string) {
    await this.vehicles.authorize(token, 'vehicles.read');
    return this.vehicles.summary();
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'View complete internal vehicle record (vehicles.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Get('admin/vehicles/:id') async detail(@Headers('authorization') token: string, @Param('id') id: string) {
    await this.vehicles.authorize(token, 'vehicles.read');
    return this.vehicles.detail(id);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Create draft vehicle (vehicles.manage)' })
  @ApiBody({ schema: vehicleInputSchema })
  @Post('admin/vehicles') async create(@Headers('authorization') token: string, @Body() body: unknown) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.create(body, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Edit vehicle details (vehicles.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { ...vehicleInputSchema, required: [] } })
  @Patch('admin/vehicles/:id') async update(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.update(id, body, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Change inventory status or publication (vehicles.manage)', description: 'Publication requires AVAILABLE status and at least one image.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', additionalProperties: false, properties: { status: { type: 'string', enum: ['DRAFT', 'AVAILABLE', 'RESERVED', 'SOLD', 'ARCHIVED'] }, isPublished: { type: 'boolean' } } } })
  @Patch('admin/vehicles/:id/status') async status(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.status(id, body, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Attach hosted vehicle image (vehicles.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: imageSchema })
  @Post('admin/vehicles/:id/images') async addImage(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.addImage(id, body, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Reorder all images; first image is cover (vehicles.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['imageIds'], additionalProperties: false, properties: { imageIds: { type: 'array', items: { type: 'string', format: 'uuid' } } } } })
  @Patch('admin/vehicles/:id/images/order') async orderImages(@Headers('authorization') token: string, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.orderImages(id, body, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Remove vehicle image reference (vehicles.manage)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'imageId', format: 'uuid' })
  @Delete('admin/vehicles/:id/images/:imageId') async deleteImage(@Headers('authorization') token: string, @Param('id') id: string, @Param('imageId') imageId: string) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.deleteImage(id, imageId, actor);
  }
}
