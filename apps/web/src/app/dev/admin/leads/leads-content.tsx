'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Inbox, RefreshCw, Search } from 'lucide-react';
import { AdminShell, type AdminRole } from '@/components/layout/admin-shell';
import { BossSelect } from '@/components/shared/boss-select';
import { LeadStatusBadge, leadStageLabels } from '@/components/admin/lead-status-badge';
import { leadsRequest, type LeadList, type LeadStatus, type LeadSummary } from '@/lib/leads';

const stages: { label: string; value: LeadStatus | '' }[] = [
  { label: 'All leads', value: '' },
  ...Object.entries(leadStageLabels).map(([value, label]) => ({
    label,
    value: value as LeadStatus,
  })),
];
const control =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-50';
const columns = 'xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_110px_110px_90px]';

export default function LeadsContent({ role }: { role: AdminRole }) {
  const [stage, setStage] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<LeadList | null>(null);
  const [summary, setSummary] = useState<LeadSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (query.trim()) params.set('search', query.trim());
      if (stage) params.set('status', stage);
      const [records, totals] = await Promise.all([
        leadsRequest<LeadList>(`?${params}`),
        leadsRequest<LeadSummary>('/summary'),
      ]);
      if (current !== requestId.current) return;
      setList(records);
      setSummary(totals);
    } catch (cause) {
      if (current !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : 'Could not load leads.');
      setList(null);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [page, query, stage]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => {
      clearTimeout(timer);
      requestId.current += 1;
    };
  }, [load]);
  function filter(next: string) {
    if (next !== stage || page !== 1) setLoading(true);
    setStage(next);
    setPage(1);
  }
  function clearFilters() {
    if (query) setLoading(true);
    setQuery('');
    filter('');
  }
  return (
    <AdminShell active="Leads" role={role}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
              Buyer enquiries
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Customer interest, conversations and sales progress.
            </p>
          </div>
          <button
            type="button"
            aria-label="Refresh leads"
            disabled={loading}
            onClick={() => void load()}
            className={control}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </header>
        <section
          aria-label="Filter by lead stage"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3 xl:grid-cols-6"
        >
          {stages.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={stage === item.value}
              onClick={() => filter(item.value)}
              className={`border-b-2 px-4 py-3 text-left transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-blue ${stage === item.value ? 'border-brand-blue bg-blue-50/70' : 'border-transparent bg-white hover:bg-slate-50'}`}
            >
              <span className="block text-xs text-slate-500">{item.label}</span>
              <strong className="mt-1 block text-xl font-semibold tabular-nums text-brand-navy">
                {summary
                  ? (item.value ? summary.counts[item.value] : summary.total).toLocaleString()
                  : '—'}
              </strong>
            </button>
          ))}
        </section>
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}
        <section
          aria-labelledby="lead-queue-heading"
          className="rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <h2 id="lead-queue-heading" className="text-sm font-semibold text-brand-navy">
              {stage ? `${leadStageLabels[stage as LeadStatus]} enquiries` : 'All enquiries'}
              <span className="ml-2 font-normal text-slate-400">
                {loading
                  ? 'Updating…'
                  : list
                    ? `${list.total.toLocaleString()} ${list.total === 1 ? 'record' : 'records'}`
                    : 'Unavailable'}
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              Open an enquiry to update its stage or add a note
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:px-5">
            <label className="flex min-w-0 basis-full items-center gap-2 rounded-md border border-slate-200 px-3 text-slate-400 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/15 sm:min-w-60 sm:flex-1 sm:basis-auto">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search leads</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                  setLoading(true);
                }}
                placeholder="Search name, phone or vehicle"
                className="h-11 min-w-0 w-full bg-transparent text-sm text-slate-700 outline-none"
              />
            </label>
            <BossSelect
              aria-label="Filter lead stage"
              value={stage}
              onChange={(event) => filter(event.target.value)}
              className="sm:w-44"
            >
              {stages.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </BossSelect>
            {(query || stage) && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-10 text-xs font-semibold text-brand-blue hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
          <div aria-busy={loading}>
            {loading ? (
              <div role="status" className="space-y-5 p-5">
                <span className="sr-only">Loading enquiries</span>
                {[0, 1, 2].map((item) => (
                  <div key={item} className="flex animate-pulse gap-4 motion-reduce:animate-none">
                    <div className="size-9 rounded-full bg-slate-100" />
                    <div className="flex-1 space-y-3">
                      <div className="h-3 w-1/2 rounded bg-slate-100" />
                      <div className="h-3 w-1/3 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : list?.items.length ? (
              <>
                <div
                  aria-hidden="true"
                  className={`hidden gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-medium text-slate-500 xl:grid ${columns}`}
                >
                  <span>Customer</span>
                  <span>Vehicle & enquiry</span>
                  <span>Stage</span>
                  <span>Received</span>
                  <span className="text-right">Review</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {list.items.map((lead) => (
                    <li
                      key={lead.id}
                      className={`grid grid-cols-2 gap-4 p-5 text-sm hover:bg-slate-50/60 xl:items-center ${columns}`}
                    >
                      <div className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1">
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-brand-navy"
                        >
                          {lead.fullName
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join('')
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/dev/admin/leads/${lead.id}?role=${role}`}
                            className="font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                          >
                            {lead.fullName}
                          </Link>
                          <a
                            href={`tel:${lead.phone}`}
                            className="mt-1 block text-xs text-slate-500 hover:text-brand-blue"
                          >
                            {lead.phone}
                          </a>
                        </div>
                      </div>
                      <div className="col-span-2 min-w-0 xl:col-span-1">
                        {lead.vehicle ? (
                          <Link
                            href={`/dev/admin/vehicles/${lead.vehicle.id}`}
                            className="text-sm font-medium text-slate-700 hover:text-brand-blue hover:underline"
                          >
                            {lead.vehicle.year} {lead.vehicle.make} {lead.vehicle.model}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Vehicle unavailable</span>
                        )}
                        <p className="mt-1 line-clamp-2 break-words text-xs leading-5 text-slate-500">
                          {lead.message || 'No message included'}
                        </p>
                      </div>
                      <div>
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          Stage
                        </span>
                        <LeadStatusBadge status={lead.status} />
                        <p className="mt-2 break-words text-xs text-slate-500">
                          {lead.owner?.fullName || 'Unassigned'}
                        </p>
                      </div>
                      <div>
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          Received
                        </span>
                        <time dateTime={lead.createdAt} className="text-xs text-slate-500">
                          {new Date(lead.createdAt).toLocaleDateString('en-GB', {
                            timeZone: 'Africa/Lagos',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </time>
                      </div>
                      <Link
                        href={`/dev/admin/leads/${lead.id}?role=${role}`}
                        className="col-span-2 inline-flex min-h-9 items-center gap-1 text-xs font-medium text-brand-blue hover:underline xl:col-span-1 xl:justify-self-end"
                      >
                        Review
                        <ArrowRight size={13} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex min-h-60 flex-col items-center justify-center px-5 py-10 text-center">
                <Inbox size={30} className="mb-3 text-slate-300" />
                <h3 className="text-sm font-semibold text-brand-navy">
                  {error
                    ? 'Enquiries unavailable'
                    : query || stage
                      ? 'No matching enquiries'
                      : 'No buyer enquiries yet'}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  {error
                    ? 'Retry loading your enquiries to continue.'
                    : query || stage
                      ? 'Try another search or clear your filters.'
                      : 'Enquiries submitted from vehicle listings will appear here.'}
                </p>
                {!error && (query || stage) && (
                  <button type="button" onClick={clearFilters} className={`${control} mt-4`}>
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
          {list && !loading && list.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
              <span>
                Showing {(list.page - 1) * list.pageSize + 1}–
                {Math.min(list.page * list.pageSize, list.total)} of {list.total.toLocaleString()}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((value) => value - 1);
                    setLoading(true);
                  }}
                  className={control}
                >
                  Previous
                </button>
                <span>
                  Page {list.page} of {Math.ceil(list.total / list.pageSize)}
                </span>
                <button
                  type="button"
                  disabled={page * list.pageSize >= list.total}
                  onClick={() => {
                    setPage((value) => value + 1);
                    setLoading(true);
                  }}
                  className={control}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
