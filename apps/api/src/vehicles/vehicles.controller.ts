import { Body, Controller, Get, Headers, Param, Patch, Post, Delete, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { VehiclesService } from './vehicles.service.js';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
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
  @ApiQuery({ name: 'model', required: false, type: String })
  @ApiQuery({ name: 'location', required: false, type: String })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @ApiQuery({ name: 'minPrice', required: false, type: Number })
  @ApiQuery({ name: 'maxPrice', required: false, type: Number })
  @ApiQuery({ name: 'minYear', required: false, type: Number })
  @ApiQuery({ name: 'maxYear', required: false, type: Number })
  @ApiQuery({ name: 'condition', required: false, type: String })
  @ApiQuery({ name: 'transmission', required: false, type: String })
  @ApiQuery({ name: 'sort', required: false, enum: ['newest', 'oldest', 'price_asc', 'price_desc', 'year_desc', 'year_asc'] })
  @Get('vehicles') publicList(@Query() query: Record<string, string>) { return this.vehicles.list(query, false); }
  @ApiOperation({ summary: 'Available make, model and location filter choices for published vehicles' })
  @Get('vehicles/filters') publicFilters() { return this.vehicles.publicFilters(); }
  @ApiOperation({ summary: 'Similar published vehicles, excluding the current vehicle' })
  @ApiParam({ name: 'slug', type: String })
  @Get('vehicles/:slug/similar') similar(@Param('slug') slug: string) { return this.vehicles.publicSimilar(slug); }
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
  @ApiOperation({ summary: 'Permanently delete an unlisted draft or archived vehicle without leads (vehicles.manage)', description: 'Published, available, reserved, sold or lead-linked vehicles cannot be deleted. Cloudinary media assets are not deleted.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Delete('admin/vehicles/:id') async delete(@Headers('authorization') token: string, @Param('id') id: string) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.delete(id, actor);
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
  @ApiOperation({ summary: 'Upload and attach a vehicle photo (vehicles.manage), max 5 MB' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } }))
  @Post('admin/vehicles/:id/images/upload') async uploadImage(@Headers('authorization') token: string, @Param('id') id: string, @UploadedFile() file: { buffer: Buffer; size: number; mimetype: string } | undefined) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.uploadImage(id, file, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Upload or replace one MP4 vehicle walkthrough, up to 30 MB (vehicles.manage)' })
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 30 * 1024 * 1024, files: 1, fields: 0 } }))
  @Post('admin/vehicles/:id/video/upload') async uploadVideo(@Headers('authorization') token: string, @Param('id') id: string, @UploadedFile() file: { buffer: Buffer; size: number; mimetype: string } | undefined) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.uploadVideo(id, file, actor);
  }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Remove a vehicle walkthrough reference (vehicles.manage); hosted file retained' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Delete('admin/vehicles/:id/video') async removeVideo(@Headers('authorization') token: string, @Param('id') id: string) {
    const actor = await this.vehicles.authorize(token, 'vehicles.manage');
    return this.vehicles.removeVideo(id, actor);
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
