import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { BlogPostStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fields = ['title', 'slug', 'excerpt', 'content', 'featuredImageUrl', 'categoryId', 'seoTitle', 'metaDescription'];
function id(value: string) { if (!uuid.test(value)) throw new BadRequestException('Invalid post ID'); return value; }
function bodyObject(value: unknown, allowed: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Expected a JSON object');
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some(key => !allowed.includes(key))) throw new BadRequestException('Unknown post field');
  return body;
}
function contentFields(body: Record<string, unknown>) {
  const lengths: Record<string, number> = { title: 240, slug: 260, excerpt: 1000, content: 100_000, featuredImageUrl: 2000, seoTitle: 240, metaDescription: 500 };
  const result: Record<string, string | null> = {};
  for (const [key, max] of Object.entries(lengths)) {
    if (body[key] === undefined) continue;
    const value = body[key];
    if (value === null && key !== 'title' && key !== 'slug') { result[key] = null; continue; }
    if (typeof value !== 'string' || value.trim().length > max || ((key === 'title' || key === 'slug') && !value.trim())) throw new BadRequestException(`Invalid ${key}`);
    result[key] = value.trim();
  }
  if (result.slug !== undefined && (result.slug === null || !slugPattern.test(result.slug))) throw new BadRequestException('Slug must use lowercase letters, numbers and hyphens');
  if (result.featuredImageUrl && !/^https:\/\/[^\s]+$/i.test(result.featuredImageUrl)) throw new BadRequestException('Featured image must be an HTTPS URL');
  if (body.categoryId !== undefined) {
    if (body.categoryId !== null && (typeof body.categoryId !== 'string' || !uuid.test(body.categoryId))) throw new BadRequestException('Invalid category ID');
    result.categoryId = body.categoryId as string | null;
  }
  return result;
}

@Injectable()
export class BlogService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService, private readonly config: ConfigService) {}

  async uploadImage(header: string, file: { buffer: Buffer; size: number; mimetype: string } | undefined) {
    const actorId = await this.auth.require(header, 'blog.manage');
    if (!file?.buffer || file.size < 1 || file.size > 5 * 1024 * 1024) throw new BadRequestException('Upload one image smaller than 5 MB');
    const bytes = file.buffer;
    const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp = bytes.length > 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    const mime = jpeg ? 'image/jpeg' : png ? 'image/png' : webp ? 'image/webp' : null;
    if (!mime || file.mimetype !== mime) throw new BadRequestException('Upload a JPEG, PNG, or WebP image');
    const cloud = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY');
    const secret = this.config.get<string>('CLOUDINARY_API_SECRET');
    if (!cloud || !apiKey || !secret || !/^[a-zA-Z0-9_-]+$/.test(cloud)) throw new ServiceUnavailableException('Blog image storage is not configured');
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(bytes)], { type: mime }), `blog.${mime.split('/')[1]}`);
    form.set('folder', 'boss-dealer/blog');
    let response: Response;
    try {
      response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${secret}`).toString('base64')}` }, body: form, signal: AbortSignal.timeout(20_000) });
    } catch { throw new ServiceUnavailableException('Image storage is temporarily unavailable'); }
    if (!response.ok) throw new ServiceUnavailableException('Image storage rejected upload');
    const result: unknown = await response.json().catch(() => null);
    if (!result || typeof result !== 'object' || !('secure_url' in result) || !('public_id' in result) || typeof result.secure_url !== 'string' || typeof result.public_id !== 'string' || !result.secure_url.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`) || !result.public_id.startsWith('boss-dealer/blog/')) throw new ServiceUnavailableException('Image storage returned an invalid response');
    await this.db.auditLog.create({ data: { actorId, action: 'blog.image.upload', entityType: 'BlogImage', entityId: result.public_id } });
    return { url: result.secure_url, publicId: result.public_id };
  }

  async categories(header: string) {
    await this.auth.require(header, 'blog.read');
    return this.db.blogCategory.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true } });
  }
  async publishedCategories() {
    return this.db.blogCategory.findMany({
      where: { posts: { some: { status: BlogPostStatus.PUBLISHED, publishedAt: { lte: new Date() } } } },
      orderBy: { name: 'asc' }, select: { name: true, slug: true },
    });
  }
  async list(query: Record<string, string>, published = false) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    const where: Prisma.BlogPostWhereInput = published ? { status: BlogPostStatus.PUBLISHED, publishedAt: { lte: new Date() } } : {};
    if (!published && query.status) {
      if (!Object.values(BlogPostStatus).includes(query.status as BlogPostStatus)) throw new BadRequestException('Invalid post status');
      where.status = query.status as BlogPostStatus;
    }
    if (query.search !== undefined) {
      const search = query.search.trim();
      if (!search || search.length > 100) throw new BadRequestException('Invalid search');
      where.OR = [{ title: { contains: search, mode: 'insensitive' } }, { excerpt: { contains: search, mode: 'insensitive' } }, { slug: { contains: search, mode: 'insensitive' } }];
    }
    if (published && query.category !== undefined) {
      if (typeof query.category !== 'string' || !slugPattern.test(query.category) || query.category.length > 140) throw new BadRequestException('Invalid category');
      where.category = { slug: query.category };
    }
    const select = published ? { id: true, title: true, slug: true, excerpt: true, featuredImageUrl: true, publishedAt: true, category: { select: { name: true, slug: true } }, author: { select: { fullName: true } } } as const : undefined;
    const items = published
      ? await this.db.blogPost.findMany({ where, select: select!, orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize })
      : await this.db.blogPost.findMany({ where, include: { category: true, author: { select: { id: true, fullName: true } } }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize });
    const total = await this.db.blogPost.count({ where });
    return { items, total, page, pageSize };
  }
  async adminList(header: string, query: Record<string, string>) {
    await this.auth.require(header, 'blog.read');
    return this.list(query);
  }
  async summary(header: string) {
    await this.auth.require(header, 'blog.read');
    const grouped = await this.db.blogPost.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = Object.fromEntries(Object.values(BlogPostStatus).map(status => [status, grouped.find(row => row.status === status)?._count._all ?? 0]));
    return { total: Object.values(counts).reduce((sum, count) => sum + count, 0), counts };
  }
  async detail(header: string, postId: string) {
    await this.auth.require(header, 'blog.read');
    const post = await this.db.blogPost.findUnique({ where: { id: id(postId) }, include: { category: true, author: { select: { id: true, fullName: true } } } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }
  async publicDetail(slug: string) {
    if (!slugPattern.test(slug) || slug.length > 260) throw new NotFoundException('Post not found');
    const post = await this.db.blogPost.findFirst({ where: { slug, status: BlogPostStatus.PUBLISHED, publishedAt: { lte: new Date() } }, select: { id: true, title: true, slug: true, excerpt: true, content: true, featuredImageUrl: true, seoTitle: true, metaDescription: true, publishedAt: true, category: { select: { name: true, slug: true } }, author: { select: { fullName: true } } } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }
  private async checkCategory(categoryId: string | null | undefined) {
    if (!categoryId) return;
    if (!await this.db.blogCategory.findUnique({ where: { id: categoryId }, select: { id: true } })) throw new BadRequestException('Unknown blog category');
  }
  async create(header: string, input: unknown) {
    const actorId = await this.auth.require(header, 'blog.manage');
    const data = contentFields(bodyObject(input, fields));
    if (!data.title || !data.slug) throw new BadRequestException('Title and slug are required');
    await this.checkCategory(data.categoryId);
    if (await this.db.blogPost.findUnique({ where: { slug: data.slug }, select: { id: true } })) throw new ConflictException('Slug already exists');
    return this.db.$transaction(async tx => {
      const post = await tx.blogPost.create({ data: { ...data, title: data.title!, slug: data.slug!, authorId: actorId } });
      await tx.auditLog.create({ data: { actorId, action: 'blog.create', entityType: 'BlogPost', entityId: post.id, newValues: { title: post.title, slug: post.slug, status: post.status } } });
      return post;
    });
  }
  async update(header: string, postId: string, input: unknown) {
    const actorId = await this.auth.require(header, 'blog.manage');
    const data = contentFields(bodyObject(input, fields));
    if (!Object.keys(data).length) throw new BadRequestException('No changes supplied');
    await this.checkCategory(data.categoryId);
    const existing = await this.db.blogPost.findUnique({ where: { id: id(postId) } });
    if (!existing) throw new NotFoundException('Post not found');
    if (data.slug && data.slug !== existing.slug && await this.db.blogPost.findUnique({ where: { slug: data.slug }, select: { id: true } })) throw new ConflictException('Slug already exists');
    return this.db.$transaction(async tx => {
      const post = await tx.blogPost.update({ where: { id: postId }, data });
      await tx.auditLog.create({ data: { actorId, action: 'blog.update', entityType: 'BlogPost', entityId: postId, oldValues: { title: existing.title, slug: existing.slug }, newValues: { title: post.title, slug: post.slug } } });
      return post;
    });
  }
  async status(header: string, postId: string, input: unknown) {
    const actorId = await this.auth.require(header, 'blog.manage');
    const body = bodyObject(input, ['status']);
    if (!Object.values(BlogPostStatus).includes(body.status as BlogPostStatus)) throw new BadRequestException('Invalid post status');
    const next = body.status as BlogPostStatus;
    return this.db.$transaction(async tx => {
      const existing = await tx.blogPost.findUnique({ where: { id: id(postId) } });
      if (!existing) throw new NotFoundException('Post not found');
      if (existing.status === next) throw new ConflictException('Post already has this status');
      if (next === BlogPostStatus.PUBLISHED && (!existing.content?.trim() || !existing.excerpt?.trim())) throw new BadRequestException('Body and excerpt are required to publish');
      const changed = await tx.blogPost.updateMany({ where: { id: postId, status: existing.status }, data: { status: next, publishedAt: next === BlogPostStatus.PUBLISHED ? new Date() : null } });
      if (!changed.count) throw new ConflictException('Post changed; reload and retry');
      await tx.auditLog.create({ data: { actorId, action: 'blog.status', entityType: 'BlogPost', entityId: postId, oldValues: { status: existing.status }, newValues: { status: next } } });
      return tx.blogPost.findUniqueOrThrow({ where: { id: postId } });
    });
  }
}
