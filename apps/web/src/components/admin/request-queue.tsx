'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ClipboardList, RefreshCw, Search, UserRound } from 'lucide-react';
import { AdminShell } from '@/components/layout/admin-shell';
import { BossSelect } from '@/components/shared/boss-select';
import { importsRequest, type ImportList, type ImportSummary } from '@/lib/imports';
import { sellRequest, sellStatuses, type SellList, type SellSummary } from '@/lib/sell-requests';
import { importStages } from '@/components/admin/import-flow';
import {
  OperationsStatusBadge,
  requestStageLabel,
  requestMoney,
  importBudget,
} from '@/components/admin/operations-presentation';

type Row = {
  id: string;
  reference: string;
  customer: string;
  vehicle: string;
  detail: string;
  status: string;
  createdAt: string;
  price: string;
  owner?: string;
  assigned?: boolean;
};
type Queue = { items: Row[]; total: number; page: number; pageSize: number };
const control =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-50';

export function RequestQueue({ kind }: { kind: 'sell' | 'import' }) {
  const importing = kind === 'import';
  const base = `/dev/admin/${importing ? 'import' : 'sell'}-requests`;
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Queue | null>(null);
  const [summary, setSummary] = useState<{ total: number; counts: Record<string, number> } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), pageSize: '20' });
    if (query.trim()) params.set('search', query.trim());
    if (status) params.set('status', status);
    try {
      let result: Queue;
      let totals: { total: number; counts: Record<string, number> };
      if (kind === 'import') {
        const [list, counts] = await Promise.all([
          importsRequest<ImportList>(`?${params}`),
          importsRequest<ImportSummary>('/summary'),
        ]);
        totals = counts;
        result = {
          ...list,
          items: list.items.map((item) => ({
            id: item.id,
            reference: item.reference,
            customer: item.customerName,
            vehicle: [item.preferredMake, item.preferredModel].filter(Boolean).join(' '),
            detail: [item.yearMin, item.yearMax].filter((value) => value != null).join(' – '),
            status: item.status,
            createdAt: item.createdAt,
            price: importBudget(item.budgetMin, item.budgetMax, item.currency),
            owner: item.assignedTo?.fullName,
            assigned: Boolean(item.assignedToId),
          })),
        };
      } else {
        const [list, counts] = await Promise.all([
          sellRequest<SellList>(`?${params}`),
          sellRequest<SellSummary>('/summary'),
        ]);
        totals = counts;
        result = {
          ...list,
          items: list.items.map((item) => ({
            id: item.id,
            reference: item.reference,
            customer: item.sellerName,
            vehicle: `${item.year} ${item.make} ${item.model}`,
            detail: [item.trim, item.mileage == null ? null : `${item.mileage.toLocaleString()} km`]
              .filter(Boolean)
              .join(' · '),
            status: item.status,
            createdAt: item.createdAt,
            price: requestMoney(item.expectedPrice),
            owner: item.owner?.fullName,
            assigned: Boolean(item.ownerId),
          })),
        };
      }
      if (current !== sequence.current) return;
      setData(result);
      setSummary(totals);
    } catch (cause) {
      if (current !== sequence.current) return;
      setData(null);
      setError(cause instanceof Error ? cause.message : 'Could not load requests.');
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [kind, page, query, status]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => {
      clearTimeout(timer);
      sequence.current += 1;
    };
  }, [load]);
  const options = importing
    ? importStages.map((stage) => ({ value: stage.code, label: stage.label }))
    : sellStatuses.map((value) => ({ value, label: requestStageLabel(value) }));
  const shortcuts = importing
    ? ['', 'SUBMITTED', 'UNDER_REVIEW', 'SHIPPING', 'READY_FOR_COLLECTION', 'DELIVERED']
    : ['', 'SUBMITTED', 'UNDER_REVIEW', 'INSPECTION_REQUIRED', 'COMPLETED', 'REJECTED'];
  function filter(next: string) {
    if (next !== status || page !== 1) setLoading(true);
    setStatus(next);
    setPage(1);
  }
  function clear() {
    if (query) setLoading(true);
    setQuery('');
    filter('');
  }
  return (
    <AdminShell active={importing ? 'Import requests' : 'Sell requests'}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
              {importing ? 'Import requests' : 'Sell requests'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {importing
                ? 'Customer preferences, sourcing and delivery progress.'
                : 'Seller submissions, inspections and offers.'}
            </p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading} className={control}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </header>
        <section
          aria-label="Request stage filters"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3 xl:grid-cols-6"
        >
          {shortcuts.map((value) => (
            <button
              type="button"
              key={value}
              onClick={() => filter(value)}
              aria-pressed={status === value}
              className={`border-b-2 px-4 py-3 text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-blue ${status === value ? 'border-brand-blue bg-blue-50/70' : 'border-transparent bg-white hover:bg-slate-50'}`}
            >
              <span className="block text-xs text-slate-500">
                {value ? requestStageLabel(value) : 'All requests'}
              </span>
              <strong className="mt-1 block text-xl font-semibold tabular-nums text-brand-navy">
                {summary
                  ? (value ? (summary.counts[value] ?? 0) : summary.total).toLocaleString()
                  : '—'}
              </strong>
            </button>
          ))}
        </section>
        {error && (
          <div
            role="alert"
            className="flex flex-wrap justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}
        <section
          aria-labelledby="request-queue-heading"
          className="rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <h2 id="request-queue-heading" className="text-sm font-semibold text-brand-navy">
              {status ? requestStageLabel(status) : importing ? 'Import desk' : 'Seller intake'}
              <span className="ml-2 font-normal text-slate-400">
                {loading
                  ? 'Updating…'
                  : data
                    ? `${data.total.toLocaleString()} ${data.total === 1 ? 'request' : 'requests'}`
                    : 'Unavailable'}
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              {importing
                ? 'Review preferences or assign a request owner'
                : 'Open a submission to review photos and ownership'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:px-5">
            <label className="flex min-w-0 basis-full items-center gap-2 rounded-md border border-slate-200 px-3 text-slate-400 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/15 sm:min-w-60 sm:flex-1 sm:basis-auto">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search requests</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                  setLoading(true);
                }}
                placeholder="Search requests"
                className="h-11 min-w-0 w-full bg-transparent text-sm text-slate-700 outline-none"
              />
            </label>
            <BossSelect
              aria-label="Filter request stage"
              value={status}
              onChange={(event) => filter(event.target.value)}
              className="sm:w-52"
            >
              <option value="">All stages</option>
              {options.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </BossSelect>
            {(query || status) && (
              <button
                type="button"
                onClick={clear}
                className="min-h-10 text-xs font-semibold text-brand-blue hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
          <div aria-busy={loading}>
            {loading ? (
              <div role="status" className="space-y-5 p-5">
                <span className="sr-only">Loading requests</span>
                {[0, 1, 2].map((item) => (
                  <div key={item} className="animate-pulse space-y-3 motion-reduce:animate-none">
                    <div className="h-3 w-1/3 rounded bg-slate-100" />
                    <div className="h-3 w-1/2 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : data?.items.length ? (
              <>
                <div
                  aria-hidden="true"
                  className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_110px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-medium text-slate-500 xl:grid"
                >
                  <span>{importing ? 'Vehicle preference' : 'Vehicle offered'}</span>
                  <span>{importing ? 'Customer / owner' : 'Seller'}</span>
                  <span>{importing ? 'Budget' : 'Expected price'}</span>
                  <span>Stage / received</span>
                  <span className="text-right">Actions</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {data.items.map((item) => (
                    <li
                      key={item.id}
                      className="grid grid-cols-2 gap-4 p-5 text-sm hover:bg-slate-50/60 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_110px] xl:items-center"
                    >
                      <div className="col-span-2 min-w-0 xl:col-span-1">
                        <Link
                          href={`${base}/detail?id=${item.id}`}
                          className="font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                        >
                          {item.vehicle}
                        </Link>
                        <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
                        <p className="mt-1 break-all text-[11px] text-slate-400">
                          {item.reference}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          {importing ? 'Customer' : 'Seller'}
                        </span>
                        <p className="break-words text-sm text-slate-700">{item.customer}</p>
                        <p
                          className={`mt-1 flex items-center gap-1 text-xs ${item.assigned ? 'text-slate-500' : 'text-amber-700'}`}
                        >
                          <UserRound size={12} aria-hidden="true" />
                          {item.owner || (item.assigned ? 'Assigned' : 'Unassigned')}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          {importing ? 'Budget' : 'Expected price'}
                        </span>
                        <p className="break-words text-sm font-semibold tabular-nums text-brand-navy">
                          {item.price}
                        </p>
                      </div>
                      <div>
                        <OperationsStatusBadge status={item.status} />
                        <time
                          dateTime={item.createdAt}
                          className="mt-2 block text-xs text-slate-400"
                        >
                          {new Date(item.createdAt).toLocaleDateString('en-GB', {
                            timeZone: 'Africa/Lagos',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </time>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-3 xl:flex-col xl:items-end">
                        <Link
                          href={`${base}/detail?id=${item.id}`}
                          className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-brand-blue hover:underline"
                        >
                          Review
                          <ArrowRight size={13} />
                        </Link>
                        {importing && (
                          <Link
                            href={`${base}/assignment?id=${item.id}`}
                            className="text-xs font-medium text-slate-500 hover:text-brand-blue hover:underline"
                          >
                            {item.assigned ? 'Reassign' : 'Assign owner'}
                          </Link>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex min-h-60 flex-col items-center justify-center px-5 py-10 text-center">
                <ClipboardList size={30} className="mb-3 text-slate-300" />
                <h3 className="text-sm font-semibold text-brand-navy">
                  {error
                    ? 'Requests unavailable'
                    : query || status
                      ? 'No matching requests'
                      : 'No requests yet'}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  {error
                    ? 'Retry loading to continue.'
                    : query || status
                      ? 'Try another search or clear your filters.'
                      : `New ${importing ? 'import' : 'seller'} submissions will appear here.`}
                </p>
                {!error && (query || status) && (
                  <button type="button" onClick={clear} className={`${control} mt-4`}>
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
          {data && !loading && data.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
              <span>
                Showing {(data.page - 1) * data.pageSize + 1}–
                {Math.min(data.page * data.pageSize, data.total)} of {data.total.toLocaleString()}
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
                  Page {data.page} of {Math.ceil(data.total / data.pageSize)}
                </span>
                <button
                  type="button"
                  disabled={page * data.pageSize >= data.total}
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
