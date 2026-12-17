'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BarChart3, CarFront, Download, FileInput, Users } from 'lucide-react';
import { ReportsShell, ReportMetric, type ReportSection } from '@/components/admin/reports-shell';
import { adminRequest } from '@/lib/admin-foundation';
import { getStaffToken } from '@/lib/inventory';

type Segment = Exclude<ReportSection, 'overview'>;
type DailyCount = { date: string; created: number };
type SectionReport = {
  section: Segment;
  period: { from: string; to: string; timezone: 'UTC'; field: 'createdAt' };
  current: { total: number; counts: Record<string, number> };
  createdInPeriod: {
    total: number;
    countsByCurrentStatus: Record<string, number>;
    daily: DailyCount[];
  };
};
type Overview = { inventory: SectionReport; leads: SectionReport; imports: SectionReport };
const dayMs = 86_400_000;
const titles = {
  overview: {
    title: 'Reports & analytics',
    description: 'A snapshot of inventory, customer leads, and import requests.',
  },
  inventory: {
    title: 'Vehicle & inventory analytics',
    description: 'Track current stock and when vehicles were added.',
  },
  leads: {
    title: 'Leads & sales reporting',
    description: 'Review enquiry stages and incoming leads.',
  },
  imports: {
    title: 'Import operations analytics',
    description: 'See request milestones and daily submissions.',
  },
} as const;
const statusLabels: Record<Segment, [string, string][]> = {
  inventory: [
    ['DRAFT', 'Draft'],
    ['AVAILABLE', 'Available'],
    ['RESERVED', 'Reserved'],
    ['SOLD', 'Sold'],
    ['ARCHIVED', 'Archived'],
  ],
  leads: [
    ['NEW', 'New'],
    ['CONTACTED', 'Contacted'],
    ['NEGOTIATING', 'Negotiating'],
    ['WON', 'Won'],
    ['LOST', 'Lost'],
  ],
  imports: [
    ['SUBMITTED', 'Submitted'],
    ['UNDER_REVIEW', 'Under review'],
    ['SOURCING', 'Sourcing'],
    ['VEHICLE_FOUND', 'Vehicle found'],
    ['CUSTOMER_APPROVAL', 'Customer approval'],
    ['PAYMENT_PURCHASE', 'Payment & purchase'],
    ['SHIPPING', 'Shipping'],
    ['CLEARING', 'Clearing'],
    ['READY_FOR_COLLECTION', 'Ready for collection'],
    ['DELIVERED', 'Delivered'],
  ],
};
function utcDate(value: number) {
  return new Date(value).toISOString().slice(0, 10);
}
function dateError(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'Enter a valid date range.';
  if (start > end) return 'The start date must be on or before the end date.';
  if ((end - start) / dayMs > 365) return 'Choose a range of no more than 366 days.';
  return '';
}

function OverviewTrend({ report }: { report: Overview }) {
  const sections = ['inventory', 'leads', 'imports'] as const;
  const days = report.inventory.createdInPeriod.daily;
  const interval = Math.max(1, Math.ceil(days.length / 12));
  const buckets = Array.from({ length: Math.ceil(days.length / interval) }, (_, index) => {
    const slice = days.slice(index * interval, (index + 1) * interval);
    return {
      from: slice[0]?.date ?? '',
      to: slice[slice.length - 1]?.date ?? '',
      values: sections.map((section) =>
        report[section].createdInPeriod.daily
          .slice(index * interval, (index + 1) * interval)
          .reduce((total, day) => total + day.created, 0),
      ),
    };
  });
  const peak = Math.max(1, ...buckets.flatMap((bucket) => bucket.values));
  return (
    <section
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
      aria-label="Record creation trends"
    >
      <h2 className="text-sm font-semibold text-brand-navy">Records added over time</h2>
      <p className="mt-1 text-xs text-slate-500">
        UTC creation dates, grouped into {interval === 1 ? 'days' : `${interval}-day periods`}.
        Hover or focus on a bar for exact counts.
      </p>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
        {[
          ['Vehicles', 'bg-brand-blue'],
          ['Leads', 'bg-amber-500'],
          ['Imports', 'bg-emerald-500'],
        ].map(([name, color]) => (
          <span key={name} className="inline-flex items-center gap-2">
            <i aria-hidden="true" className={`h-2.5 w-2.5 rounded-sm ${color}`} />
            {name}
          </span>
        ))}
      </div>
      <div className="mt-5 flex h-44 items-end gap-1 border-b border-slate-200 pb-2 sm:gap-2">
        {buckets.map((bucket) => (
          <div
            key={bucket.from}
            className="flex h-full min-w-0 flex-1 items-end justify-center gap-0.5"
            aria-label={`${bucket.from} to ${bucket.to}: ${bucket.values[0]} vehicles, ${bucket.values[1]} leads, ${bucket.values[2]} imports`}
          >
            {bucket.values.map((value, index) => (
              <div
                key={sections[index]}
                tabIndex={0}
                title={`${bucket.from} to ${bucket.to}: ${value} ${sections[index]}`}
                className={`min-w-0 flex-1 rounded-t-sm focus-visible:outline-2 focus-visible:outline-brand-navy ${['bg-brand-blue', 'bg-amber-500', 'bg-emerald-500'][index]}`}
                style={{ height: value ? `${Math.max(3, (value / peak) * 100)}%` : '0px' }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>{days[0]?.date}</span>
        <span>{days[days.length - 1]?.date}</span>
      </div>
      {!buckets.some((bucket) => bucket.values.some((value) => value > 0)) && (
        <p className="mt-4 text-sm text-slate-500">No records were created in this period.</p>
      )}
      <details className="mt-4 text-xs text-slate-500">
        <summary className="min-h-9 cursor-pointer font-medium text-brand-blue">
          View exact counts
        </summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-left">
            <caption className="sr-only">Records added in each chart period, UTC</caption>
            <thead>
              <tr>
                {['From', 'To', 'Vehicles', 'Leads', 'Imports'].map((label) => (
                  <th key={label} scope="col" className="px-2 py-2 font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.from} className="border-t border-slate-100">
                  <th scope="row" className="px-2 py-2 font-normal">
                    {bucket.from}
                  </th>
                  <td className="px-2">{bucket.to}</td>
                  {bucket.values.map((value, index) => (
                    <td key={index} className="px-2 tabular-nums">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="sr-only">
        {buckets
          .map(
            (bucket) =>
              `${bucket.from} to ${bucket.to}: ${bucket.values[0]} vehicles, ${bucket.values[1]} leads, ${bucket.values[2]} imports`,
          )
          .join('; ')}
      </p>
    </section>
  );
}

export function ReportsContent({ section }: { section: ReportSection }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [period, setPeriod] = useState({ from: '', to: '' });
  useEffect(() => {
    const timer = setTimeout(() => {
      const end = Date.now();
      const initial = { from: utcDate(end - 29 * dayMs), to: utcDate(end) };
      setFrom(initial.from);
      setTo(initial.to);
      setPeriod(initial);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  const [report, setReport] = useState<SectionReport | Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterError, setFilterError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [revision, setRevision] = useState(0);
  const load = useCallback(async () => {
    const filters = new URLSearchParams(period);
    return adminRequest<SectionReport | Overview>(`admin/reports/${section}?${filters}`);
  }, [period, section]);
  useEffect(() => {
    if (!period.from || !period.to) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setReport(null);
      setError('');
      void load()
        .then((data) => {
          if (active) {
            setReport(data);
            setError('');
          }
        })
        .catch((cause) => {
          if (active) {
            setReport(null);
            setError(cause instanceof Error ? cause.message : 'Could not load report');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load, revision, period.from, period.to]);
  const overview = section === 'overview' ? (report as Overview | null) : null;
  const detail = section !== 'overview' ? (report as SectionReport | null) : null;
  const current = detail?.current;
  const maxDaily = Math.max(1, ...(detail?.createdInPeriod.daily.map((day) => day.created) ?? []));
  const cards =
    section === 'overview'
      ? [
          { label: 'Vehicles in inventory', value: overview?.inventory.current.total ?? null },
          { label: 'Customer leads', value: overview?.leads.current.total ?? null },
          { label: 'Import requests', value: overview?.imports.current.total ?? null },
        ]
      : [
          { label: 'All-time records', value: current?.total ?? null },
          { label: 'Created in period', value: detail?.createdInPeriod.total ?? null },
          ...statusLabels[section].map(([code, label]) => ({
            label,
            value: current?.counts[code] ?? null,
          })),
        ];

  function preset(days: number, now: number) {
    setLoading(true);
    const next = { from: utcDate(now - (days - 1) * dayMs), to: utcDate(now) };
    setFrom(next.from);
    setTo(next.to);
    setFilterError('');
    setPeriod(next);
    setRevision((value) => value + 1);
  }
  async function download() {
    if (section === 'overview' || downloading || loading) return;
    const token = getStaffToken();
    if (!token) {
      setError('Sign in to download reports.');
      return;
    }
    setDownloading(true);
    try {
      const filters = new URLSearchParams(period);
      const response = await fetch(
        `/api/admin-foundation/admin/reports/exports/${section}.csv?${filters}`,
        { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        if (response.status === 401 && getStaffToken() === token)
          window.dispatchEvent(new CustomEvent('staff-session-expired', { detail: token }));
        throw new Error(`Could not download report (${response.status}).`);
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${section}-${period.from}-to-${period.to}.csv`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not download report');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <ReportsShell current={section} {...titles[section]}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {period.from
            ? `Applied period: ${period.from} to ${period.to} (UTC)`
            : 'Preparing report dates...'}
        </p>
        <div className="flex flex-wrap gap-2" aria-label="Quick report periods">
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              disabled={downloading}
              onClick={() => preset(days, Date.now())}
              className="min-h-10 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-50"
            >
              Last {days} days
            </button>
          ))}
        </div>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const problem = dateError(from, to);
          setFilterError(problem);
          if (problem) return;
          setLoading(true);
          setPeriod({ from, to });
          setRevision((value) => value + 1);
        }}
        className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <label className="min-w-0 flex-1 text-xs font-medium text-slate-500">
          From (UTC)
          <input
            type="date"
            required
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setFilterError('');
            }}
            aria-invalid={Boolean(filterError)}
            className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand-blue"
          />
        </label>
        <label className="min-w-0 flex-1 text-xs font-medium text-slate-500">
          To (UTC)
          <input
            type="date"
            required
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setFilterError('');
            }}
            aria-invalid={Boolean(filterError)}
            className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand-blue"
          />
        </label>
        <button
          type="submit"
          disabled={downloading || !from || !to}
          className="min-h-10 rounded-md bg-brand-navy hover:bg-brand-blue disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white"
        >
          Apply dates
        </button>
        {section !== 'overview' && (
          <button
            type="button"
            disabled={downloading || loading || !detail}
            onClick={() => void download()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-brand-navy disabled:opacity-50"
          >
            <Download size={16} />
            {downloading ? 'Preparing…' : 'Download CSV'}
          </button>
        )}
      </form>
      {filterError && (
        <p role="alert" className="text-sm text-red-700">
          {filterError}
        </p>
      )}

      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-brand-navy">
        <strong>Current snapshot:</strong> status counts cover all records. Daily counts show
        records created from {period.from} to {period.to} (UTC), including zero days.
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}{' '}
          <button
            type="button"
            onClick={() => setRevision((value) => value + 1)}
            className="font-semibold underline"
          >
            Retry
          </button>
        </p>
      )}
      <section aria-label="Report summary" className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {cards.map((card) => (
          <ReportMetric
            key={card.label}
            {...card}
            hint={
              loading
                ? 'Loading…'
                : card.value === null
                  ? 'Unavailable'
                  : card.label === 'Created in period'
                    ? 'Created during selected dates'
                    : 'Current all-time count'
            }
          />
        ))}
      </section>
      {loading && (
        <p role="status" className="text-sm text-slate-500">
          Loading report...
        </p>
      )}
      {overview && <OverviewTrend report={overview} />}
      {overview && (
        <section className="grid gap-4 md:grid-cols-3" aria-label="Report categories">
          {(
            [
              { title: 'Inventory', segment: 'inventory', icon: CarFront },
              { title: 'Leads & sales', segment: 'leads', icon: Users },
              { title: 'Import operations', segment: 'imports', icon: FileInput },
            ] as const
          ).map(({ title, segment, icon: Icon }) => (
            <Link
              key={title}
              href={`/dev/admin/reports/${segment}`}
              className="group rounded-lg border border-slate-200 bg-white p-5 hover:border-brand-blue/40"
            >
              <span className="flex items-center gap-3 font-semibold text-brand-navy">
                <Icon size={19} className="text-brand-blue" />
                {title}
              </span>
              <p className="mt-3 text-sm text-slate-600">
                {overview[segment].createdInPeriod.total.toLocaleString()} created in selected
                period
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
                View report <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </section>
      )}
      {detail && (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-brand-navy">Daily submissions</h2>
            <p className="mt-1 text-xs text-slate-500">Created records per UTC date</p>
            <div
              className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-2"
              role="list"
              aria-label="Daily created records"
            >
              {detail.createdInPeriod.daily.map((row) => (
                <div key={row.date} role="listitem" className="flex items-center gap-3 text-xs">
                  <time className="w-24 shrink-0 text-slate-600">{row.date}</time>
                  <div className="h-2 flex-1 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-brand-blue"
                      style={{
                        width: `${row.created === 0 ? 0 : Math.max(4, Math.round((row.created / maxDaily) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="w-10 text-right font-semibold tabular-nums text-brand-navy">
                    {row.created}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-brand-navy">
              Current status of records created in period
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              These are their statuses now, not on submission day.
            </p>
            <dl className="mt-4 space-y-2">
              {statusLabels[detail.section].map(([code, label]) => (
                <div
                  key={code}
                  className="flex justify-between border-b border-slate-100 py-2 text-sm"
                >
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="font-semibold tabular-nums text-brand-navy">
                    {detail.createdInPeriod.countsByCurrentStatus[code] ?? 0}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
      <p className="border-t border-slate-200 pt-4 text-xs text-slate-500">
        <BarChart3 size={15} className="mr-1 inline text-brand-blue" />
        Figures describe record creation and current status. They do not represent revenue,
        conversion, historical stage movement, or staff performance.
      </p>
    </ReportsShell>
  );
}
