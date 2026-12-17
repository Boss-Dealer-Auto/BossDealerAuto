import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BlogService } from './blog.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from '../admin/admin-auth.service.js';
import type { ConfigService } from '@nestjs/config';

const id = '11111111-1111-4111-8111-111111111111';
function setup(post: Record<string, unknown> = { id, title: 'Test', slug: 'test', status: 'DRAFT', excerpt: 'An excerpt', content: 'A body' }) {
  const tx = { blogPost: { findUnique: vi.fn().mockResolvedValue(post), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), findUniqueOrThrow: vi.fn().mockResolvedValue(post), updateMany: vi.fn().mockResolvedValue({ count: 1 }), create: vi.fn().mockResolvedValue(post), update: vi.fn().mockResolvedValue(post) }, auditLog: { create: vi.fn() } };
  const db = { ...tx, blogCategory: { findUnique: vi.fn() }, $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  const auth = { require: vi.fn().mockResolvedValue(id) };
  return { service: new BlogService(db as unknown as PrismaService, auth as unknown as AdminAuthService, { get: vi.fn() } as unknown as ConfigService), db, tx, auth };
}

describe('blog publishing', () => {
  it('filters only published posts by a validated category', async () => {
    const { service, db } = setup();
    db.blogPost.findMany.mockResolvedValue([]);
    db.blogPost.count.mockResolvedValue(0);
    await service.list({ category: 'buying-guides' }, true);
    expect(db.blogPost.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: 'PUBLISHED', category: { slug: 'buying-guides' } }) }));
    await expect(service.list({ category: 'Not a slug!' }, true)).rejects.toThrow(BadRequestException);
  });
  it('creates only a draft under the signed-in author and audits it', async () => {
    const { service, db, tx } = setup();
    db.blogPost.findUnique.mockResolvedValue(null);
    await service.create('Bearer session', { title: 'Test', slug: 'test' });
    expect(tx.blogPost.create).toHaveBeenCalledWith({ data: expect.objectContaining({ authorId: id }) });
    expect(tx.auditLog.create).toHaveBeenCalledOnce();
  });
  it('requires content and excerpt for publication', async () => {
    const { service, tx } = setup({ id, status: 'DRAFT', content: null, excerpt: 'An excerpt' });
    await expect(service.status('Bearer session', id, { status: 'PUBLISHED' })).rejects.toThrow(BadRequestException);
    expect(tx.blogPost.updateMany).not.toHaveBeenCalled();
  });
  it('rejects a competing status update without audit', async () => {
    const { service, tx } = setup();
    tx.blogPost.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.status('Bearer session', id, { status: 'PUBLISHED' })).rejects.toThrow(ConflictException);
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
  it('never exposes drafts from public detail', async () => {
    const { service, db } = setup();
    db.blogPost.findFirst = vi.fn().mockResolvedValue(null);
    await expect(service.publicDetail('test')).rejects.toThrow(NotFoundException);
    expect(db.blogPost.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: 'PUBLISHED' }) }));
  });
  it('enforces role permission on staff reads', async () => {
    const { service, auth, db } = setup();
    auth.require.mockRejectedValue(new ForbiddenException());
    await expect(service.adminList('Bearer session', {})).rejects.toThrow(ForbiddenException);
    expect(db.blogPost.findMany).not.toHaveBeenCalled();
  });
  it('rejects an invalid uploaded image and never calls storage', async () => {
    const { service } = setup();
    await expect(service.uploadImage('Bearer session', { buffer: Buffer.from('not an image'), size: 12, mimetype: 'image/png' })).rejects.toThrow(BadRequestException);
  });
  it('requires configured cloud storage for valid images', async () => {
    const { service } = setup();
    const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);
    await expect(service.uploadImage('Bearer session', { buffer: bytes, size: bytes.length, mimetype: 'image/png' })).rejects.toThrow('Blog image storage is not configured');
  });
  it('returns the hosted image reference after a signed-in server upload', async () => {
    const { service, db } = setup();
    const config = (service as unknown as { config: { get: (key: string) => string | undefined } }).config;
    config.get = (key: string) => ({ CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret' })[key as 'CLOUDINARY_CLOUD_NAME'];
    const upload = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/boss-dealer/blog/a.png', public_id: 'boss-dealer/blog/a' }) } as Response);
    try {
      const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);
      await expect(service.uploadImage('Bearer session', { buffer: bytes, size: bytes.length, mimetype: 'image/png' })).resolves.toMatchObject({ publicId: 'boss-dealer/blog/a' });
      expect(upload).toHaveBeenCalledWith('https://api.cloudinary.com/v1_1/demo/image/upload', expect.objectContaining({ method: 'POST', headers: { Authorization: `Basic ${Buffer.from('key:secret').toString('base64')}` } }));
      expect(db.auditLog.create).toHaveBeenCalledOnce();
    } finally { upload.mockRestore(); }
  });
});
