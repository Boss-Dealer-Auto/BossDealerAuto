import { Body, Controller, Get, Headers, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { BlogService } from './blog.service.js';

const fields = { title: { type: 'string', maxLength: 240 }, slug: { type: 'string', example: 'buying-a-used-car' }, excerpt: { type: 'string', nullable: true }, content: { type: 'string', nullable: true }, categoryId: { type: 'string', format: 'uuid', nullable: true }, featuredImageUrl: { type: 'string', format: 'uri', nullable: true }, seoTitle: { type: 'string', nullable: true }, metaDescription: { type: 'string', nullable: true } } as const;

@ApiTags('Blog')
@Controller()
export class BlogController {
  constructor(private readonly blog: BlogService) {}

  @ApiOperation({ summary: 'Public published article list' })
  @Get('blog/posts') published(@Query() query: Record<string, string>) { return this.blog.list(query, true); }
  @ApiOperation({ summary: 'Categories containing published articles' })
  @Get('blog/categories') publishedCategories() { return this.blog.publishedCategories(); }
  @ApiOperation({ summary: 'Public published article by slug' })
  @Get('blog/posts/:slug') publishedDetail(@Param('slug') slug: string) { return this.blog.publicDetail(slug); }

  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Seeded blog categories (blog.read)' })
  @Get('admin/blog/categories') categories(@Headers('authorization') header: string) { return this.blog.categories(header); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Upload a blog image to Cloudinary (blog.manage); multipart file, max 5 MB' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } }))
  @Post('admin/blog/images') upload(@Headers('authorization') header: string, @UploadedFile() file: { buffer: Buffer; size: number; mimetype: string } | undefined) { return this.blog.uploadImage(header, file); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Search all articles including drafts (blog.read)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  @Get('admin/blog/posts') list(@Headers('authorization') header: string, @Query() query: Record<string, string>) { return this.blog.adminList(header, query); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Article counts by status (blog.read)' })
  @Get('admin/blog/summary') summary(@Headers('authorization') header: string) { return this.blog.summary(header); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Article details including drafts (blog.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @Get('admin/blog/posts/:id') detail(@Headers('authorization') header: string, @Param('id') id: string) { return this.blog.detail(header, id); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Create a draft (blog.manage)' })
  @ApiBody({ schema: { type: 'object', required: ['title', 'slug'], additionalProperties: false, properties: fields } })
  @Post('admin/blog/posts') create(@Headers('authorization') header: string, @Body() body: unknown) { return this.blog.create(header, body); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Edit a draft or published article (blog.manage)' })
  @ApiBody({ schema: { type: 'object', additionalProperties: false, properties: fields } })
  @Patch('admin/blog/posts/:id') update(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.blog.update(header, id, body); }
  @ApiBearerAuth('staff-session')
  @ApiOperation({ summary: 'Publish, archive, or return article to draft (blog.manage)' })
  @ApiBody({ schema: { type: 'object', required: ['status'], additionalProperties: false, properties: { status: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] } } } })
  @Patch('admin/blog/posts/:id/status') status(@Headers('authorization') header: string, @Param('id') id: string, @Body() body: unknown) { return this.blog.status(header, id, body); }
}
