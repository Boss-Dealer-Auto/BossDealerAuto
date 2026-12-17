import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
@Injectable()
export class NotificationsService {
 constructor(private readonly db: PrismaService) {}
 async create(audience: string, recipient: string, title: string, message: string, href: string, key: string) {
  await this.db.$executeRaw`INSERT INTO app_notifications (id,audience,recipient,title,message,href,event_key) VALUES (${randomUUID()}::uuid,${audience},${recipient.toLowerCase()},${title},${message},${href},${key}) ON CONFLICT (audience,recipient,event_key) DO NOTHING`;
 }
 async list(audience: string, recipient: string) {
  const items = await this.db.$queryRaw`SELECT id,title,message,href,read_at AS "readAt",created_at AS "createdAt" FROM app_notifications WHERE audience=${audience} AND recipient=${recipient.toLowerCase()} ORDER BY created_at DESC,id DESC LIMIT 50`;
  const counts = await this.db.$queryRaw<{count: number}[]>`SELECT count(*)::int AS count FROM app_notifications WHERE audience=${audience} AND recipient=${recipient.toLowerCase()} AND read_at IS NULL`;
  return { items, unread: counts[0]?.count ?? 0 };
 }
 async read(audience: string, recipient: string, id: string) {
  await this.db.$executeRaw`UPDATE app_notifications SET read_at=COALESCE(read_at,now()) WHERE audience=${audience} AND recipient=${recipient.toLowerCase()} AND (${id}='all' OR id::text=${id})`;
  return { ok: true };
 }
}
