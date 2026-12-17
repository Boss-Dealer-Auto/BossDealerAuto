'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CarFront,
  Globe,
  GlobeLock,
  MapPin,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { AdminShell } from '@/components/layout/admin-shell';
import { BossSelect } from '@/components/shared/boss-select';
import { VehicleActions } from '@/components/vehicles/vehicle-actions';
import {
  VehicleStatusBadge,
  type VehicleStatus as BadgeStatus,
} from '@/components/vehicles/vehicle-status-badge';
import {
  inventoryRequest,
  type VehicleList,
  type VehicleStatus,
  type VehicleSummary,
} from '@/lib/inventory';

const statuses: VehicleStatus[] = ['AVAILABLE', 'RESERVED', 'DRAFT', 'SOLD', 'ARCHIVED'];
const filters = [
  { label: 'All vehicles', value: '' },
  ...statuses.map((value) => ({ label: value[0] + value.slice(1).toLowerCase(), value })),
];
const control =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-50';

export default function VehicleInventory() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<VehicleList | null>(null);
  const [summary, setSummary] = useState<VehicleSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const parameters = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (query.trim()) parameters.set('search', query.trim());
      if (status) parameters.set('status', status);
      const [records, totals] = await Promise.all([
        inventoryRequest<VehicleList>(`?${parameters}`),
        inventoryRequest<VehicleSummary>('/summary'),
      ]);
      if (current !== requestId.current) return;
      setList(records);
      setSummary(totals);
    } catch (cause) {
      if (current !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : 'Could not load inventory.');
      setList(null);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [page, query, status]);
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
    setStatus(next);
    setPage(1);
    if (next !== status || page !== 1) setLoading(true);
  }
  function clearFilters() {
    if (query) setLoading(true);
    setQuery('');
    filter('');
  }
  return (
    <AdminShell active="Vehicles">
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
              Vehicle inventory
            </h1>
            <p className="mt-1 text-sm text-slate-500">Stock, pricing and what buyers can see.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Refresh inventory"
              disabled={loading}
              onClick={() => void load()}
              className={control}
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <Link
              href="/dev/admin/vehicles/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
            >
              <Plus size={16} />
              Add vehicle
            </Link>
          </div>
        </header>
        <section
          aria-label="Inventory status filters"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3 xl:grid-cols-6"
        >
          {filters.map((item) => (
            <button
              type="button"
              key={item.value}
              aria-pressed={status === item.value}
              onClick={() => filter(item.value)}
              className={`border-b-2 px-4 py-3 text-left transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-blue ${status === item.value ? 'border-brand-blue bg-blue-50/70' : 'border-transparent bg-white hover:bg-slate-50'}`}
            >
              <span className="block text-xs text-slate-500">{item.label}</span>
              <strong className="mt-1 block text-xl font-semibold tabular-nums text-brand-navy">
                {summary
                  ? (item.value
                      ? summary.counts[item.value as VehicleStatus]
                      : summary.total
                    ).toLocaleString()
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
          aria-labelledby="records-heading"
          className="rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
            <h2 id="records-heading" className="text-sm font-semibold text-brand-navy">
              {status ? filters.find((item) => item.value === status)?.label : 'All stock'}
              <span className="ml-2 font-normal text-slate-400">
                {loading
                  ? 'Updating…'
                  : list
                    ? `${list.total.toLocaleString()} ${list.total === 1 ? 'vehicle' : 'vehicles'}`
                    : 'Unavailable'}
              </span>
            </h2>
            <span className="text-xs text-slate-500">
              Stock status and website visibility are managed separately
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:px-5">
            <label className="flex min-w-0 basis-full items-center gap-2 rounded-md border border-slate-200 px-3 text-slate-400 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/15 sm:min-w-60 sm:flex-1 sm:basis-auto">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search vehicles</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                  setLoading(true);
                }}
                placeholder="Search make, model or stock ID"
                className="h-11 min-w-0 w-full bg-transparent text-sm text-slate-700 outline-none"
              />
            </label>
            <BossSelect
              aria-label="Filter vehicle status"
              value={status}
              onChange={(event) => filter(event.target.value)}
              className="h-11 sm:w-44"
            >
              <option value="">All statuses</option>
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {item[0] + item.slice(1).toLowerCase()}
                </option>
              ))}
            </BossSelect>
            {(query || status) && (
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
              <div role="status" className="space-y-4 p-5">
                <span className="sr-only">Loading vehicles</span>
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="flex animate-pulse items-center gap-4 motion-reduce:animate-none"
                  >
                    <div className="h-20 w-28 shrink-0 rounded-md bg-slate-100" />
                    <div className="flex-1 space-y-3">
                      <div className="h-3 w-2/3 rounded bg-slate-100" />
                      <div className="h-3 w-1/3 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : list?.items.length ? (
              <>
                <div
                  className="hidden grid-cols-[minmax(0,2fr)_minmax(130px,0.9fr)_minmax(100px,0.7fr)_minmax(100px,0.7fr)_40px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-medium text-slate-500 xl:grid"
                  aria-hidden="true"
                >
                  <span>Vehicle</span>
                  <span>Asking price</span>
                  <span>Stock status</span>
                  <span>Website</span>
                  <span className="sr-only">Actions</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {list.items.map((vehicle) => (
                    <li
                      key={vehicle.id}
                      className="grid grid-cols-2 gap-4 p-4 transition-colors hover:bg-slate-50/60 sm:p-5 xl:grid-cols-[minmax(0,2fr)_minmax(130px,0.9fr)_minmax(100px,0.7fr)_minmax(100px,0.7fr)_40px] xl:items-center"
                    >
                      <div className="col-span-2 flex min-w-0 items-center gap-4 xl:col-span-1">
                        <Link
                          href={`/dev/admin/vehicles/${vehicle.id}`}
                          aria-label={`View ${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                          className="relative flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-100 bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-blue"
                        >
                          {vehicle.images[0] ? (
                            <Image
                              src={vehicle.images[0].url}
                              alt=""
                              fill
                              sizes="112px"
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <span className="flex flex-col items-center gap-1 text-[10px] text-slate-400">
                              <CarFront size={22} />
                              No photo
                            </span>
                          )}
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/dev/admin/vehicles/${vehicle.id}`}
                            className="text-sm font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                          >
                            {vehicle.year} {vehicle.make} {vehicle.model}
                          </Link>
                          <p className="mt-1 text-xs text-slate-500">
                            {[
                              vehicle.trim,
                              vehicle.mileage == null
                                ? null
                                : `${vehicle.mileage.toLocaleString()} km`,
                              vehicle.transmission,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Specifications not recorded'}
                          </p>
                          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-400">
                            <MapPin size={12} aria-hidden="true" />
                            {vehicle.location || 'Location not recorded'}
                            {vehicle.isFeatured && (
                              <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                Featured
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div>
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          Asking price
                        </span>
                        <p className="text-base font-semibold tabular-nums text-brand-navy">
                          {vehicle.currency === 'NGN' ? '₦' : `${vehicle.currency} `}
                          {Number(vehicle.price).toLocaleString('en-NG')}
                        </p>
                      </div>
                      <div>
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          Stock status
                        </span>
                        <VehicleStatusBadge status={vehicle.status.toLowerCase() as BadgeStatus} />
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        {vehicle.isPublished ? (
                          <Globe size={14} className="text-emerald-600" aria-hidden="true" />
                        ) : (
                          <GlobeLock size={14} className="text-slate-400" aria-hidden="true" />
                        )}
                        <span
                          className={vehicle.isPublished ? 'text-emerald-700' : 'text-slate-500'}
                        >
                          {vehicle.isPublished ? 'Published' : 'Hidden'}
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-3 xl:col-span-1 xl:justify-end">
                        <Link
                          href={`/dev/admin/vehicles/${vehicle.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-blue xl:hidden"
                        >
                          View record
                          <ArrowRight size={13} />
                        </Link>
                        <VehicleActions vehicle={vehicle} onUpdated={load} />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex min-h-60 flex-col items-center justify-center px-5 py-10 text-center">
                <CarFront size={30} className="mb-3 text-slate-300" />
                <h3 className="text-sm font-semibold text-brand-navy">
                  {error
                    ? 'Inventory unavailable'
                    : query || status
                      ? 'No matching vehicles'
                      : 'Your inventory starts here'}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  {error
                    ? 'Retry loading your stock to continue.'
                    : query || status
                      ? 'Try another search or clear your filters to see all stock.'
                      : 'Add your first vehicle, upload photos and prepare it for publication.'}
                </p>
                {!error &&
                  (query || status ? (
                    <button type="button" onClick={clearFilters} className={`${control} mt-4`}>
                      Clear filters
                    </button>
                  ) : (
                    <Link href="/dev/admin/vehicles/new" className={`${control} mt-4`}>
                      <Plus size={15} />
                      Add vehicle
                    </Link>
                  ))}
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
