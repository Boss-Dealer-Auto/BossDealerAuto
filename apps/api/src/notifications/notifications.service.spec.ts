import { describe, it, expect, vi } from 'vitest';
import { NotificationsService } from './notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
describe('notification inbox isolation', () => {
 it('scopes reads to the authenticated audience and normalized recipient', async () => {
  const db = { $executeRaw: vi.fn().mockResolvedValue(1) };
  await new NotificationsService(db as unknown as PrismaService).read('customer', 'ME@example.com', 'all');
  const args = db.$executeRaw.mock.calls[0]!;
  expect(args.slice(1)).toEqual(['customer', 'me@example.com', 'all', 'all']);
  expect(args[0].join('?')).toContain('audience=? AND recipient=?');
 });
 it('returns an unread count independent of the latest fifty messages', async () => {
  const db = { $queryRaw: vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{count: 70}]) };
  expect(await new NotificationsService(db as unknown as PrismaService).list('staff','A@example.com')).toEqual({items:[],unread:70});
  expect(db.$queryRaw.mock.calls[0]!.slice(1)).toEqual(['staff','a@example.com']);
 });
});
