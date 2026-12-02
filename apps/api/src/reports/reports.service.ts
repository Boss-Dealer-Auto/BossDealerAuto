import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { VehicleStatus, LeadStatus, ImportRequestStatus } from '../generated/prisma/enums.js';

type Section = 'inventory' | 'leads' | 'imports';
type Range = { from: string; to: string; start: Date; endExclusive: Date };
type CountRow = { status: string; _count: { _all: number } };
const statuses: Record<Section, string[]> = { inventory: Object.values(VehicleStatus), leads: Object.values(LeadStatus), imports: Object.values(ImportRequestStatus) };
const dayMs = 86_400_000;
function dateOnly(value: Date) { return value.toISOString().slice(0, 10); }
function range(query: Record<string, string>): Range {
  if (Object.keys(query).some(key => key !== 'from' && key !== 'to')) throw new BadRequestException('Unknown report filter');
  const today = dateOnly(new Date());
  const to = query.to ?? today;
  function parse(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Use YYYY-MM-DD dates');
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || dateOnly(parsed) !== value) throw new BadRequestException('Invalid report date');
    return parsed;
  }
  const end = parse(to);
  const from = query.from ?? dateOnly(new Date(end.getTime() - 29 * dayMs));
  const start = parse(from);
  const days = (end.getTime() - start.getTime()) / dayMs;
  if (days < 0 || days > 365) throw new BadRequestException('Report range must cover 1 to 366 days');
  return { from, to, start, endExclusive: new Date(end.getTime() + dayMs) };
}
function counts(rows: CountRow[], section: Section) {
  return Object.fromEntries(statuses[section].map(status => [status, rows.find(row => row.status === status)?._count._all ?? 0]));
}

@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService) {}

  private async aggregate(section: Section, period: Range) {
    const dateFilter = { createdAt: { gte: period.start, lt: period.endExclusive } };
    const [current, created, rows] = section === 'inventory' ? await Promise.all([
      this.db.vehicle.groupBy({ by: ['status'], _count: { _all: true } }),
      this.db.vehicle.groupBy({ by: ['status'], where: dateFilter, _count: { _all: true } }),
      this.db.$queryRaw<{ day: Date; count: number }[]>`SELECT date_trunc('day', created_at) AS day, COUNT(*)::int AS count FROM vehicles WHERE created_at >= ${period.start} AND created_at < ${period.endExclusive} GROUP BY 1 ORDER BY 1`,
    ]) : section === 'leads' ? await Promise.all([
      this.db.lead.groupBy({ by: ['status'], _count: { _all: true } }),
      this.db.lead.groupBy({ by: ['status'], where: dateFilter, _count: { _all: true } }),
      this.db.$queryRaw<{ day: Date; count: number }[]>`SELECT date_trunc('day', created_at) AS day, COUNT(*)::int AS count FROM leads WHERE created_at >= ${period.start} AND created_at < ${period.endExclusive} GROUP BY 1 ORDER BY 1`,
    ]) : await Promise.all([
      this.db.importRequest.groupBy({ by: ['status'], _count: { _all: true } }),
      this.db.importRequest.groupBy({ by: ['status'], where: dateFilter, _count: { _all: true } }),
      this.db.$queryRaw<{ day: Date; count: number }[]>`SELECT date_trunc('day', created_at) AS day, COUNT(*)::int AS count FROM import_requests WHERE created_at >= ${period.start} AND created_at < ${period.endExclusive} GROUP BY 1 ORDER BY 1`,
    ]);
    const currentCounts = counts(current, section);
    const createdCountsByCurrentStatus = counts(created, section);
    const countByDay = new Map(rows.map(row => [dateOnly(new Date(row.day)), Number(row.count)]));
    const daily = Array.from({ length: Math.round((period.endExclusive.getTime() - period.start.getTime()) / dayMs) }, (_, index) => {
      const date = dateOnly(new Date(period.start.getTime() + index * dayMs));
      return { date, created: countByDay.get(date) ?? 0 };
    });
    return {
      section, period: { from: period.from, to: period.to, timezone: 'UTC', field: 'createdAt' },
      current: { total: Object.values(currentCounts).reduce((sum, count) => sum + count, 0), counts: currentCounts },
      createdInPeriod: { total: daily.reduce((sum, row) => sum + row.created, 0), countsByCurrentStatus: createdCountsByCurrentStatus, daily },
    };
  }

  async section(header: string, section: Section, query: Record<string, string>) {
    await this.auth.superAdmin(header);
    return this.aggregate(section, range(query));
  }
  async overview(header: string, query: Record<string, string>) {
    await this.auth.superAdmin(header);
    const period = range(query);
    const [inventory, leads, imports] = await Promise.all([
      this.aggregate('inventory', period), this.aggregate('leads', period), this.aggregate('imports', period),
    ]);
    return { period: inventory.period, inventory, leads, imports };
  }
  async csv(header: string, section: string, query: Record<string, string>) {
    await this.auth.superAdmin(header);
    if (!['inventory', 'leads', 'imports'].includes(section)) throw new BadRequestException('Invalid report section');
    const result = await this.aggregate(section as Section, range(query));
    const data = `date,created_count\r\n${result.createdInPeriod.daily.map(row => `${row.date},${row.created}`).join('\r\n')}\r\n`;
    return { filename: `${section}-${result.period.from}-to-${result.period.to}.csv`, data };
  }
}
