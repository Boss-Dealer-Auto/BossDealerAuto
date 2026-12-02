'use client';

import { BossSelect } from '@/components/shared/boss-select';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { CarFront, ClipboardCheck, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { AdminShell } from '@/components/layout/admin-shell';
import { VehicleActions } from '@/components/vehicles/vehicle-actions';
import {
  inventoryRequest,
  type VehicleList,
  type VehicleStatus,
  type VehicleSummary,
} from '@/lib/inventory';

const metrics = ['All vehicles', 'Available', 'Reserved', 'Draft', 'Sold'];
const statuses: VehicleStatus[] = ['AVAILABLE', 'RESERVED', 'DRAFT', 'SOLD', 'ARCHIVED'];
const recordColumns =
  'sm:grid-cols-[minmax(0,2.2fr)_minmax(145px,1fr)_minmax(100px,0.85fr)_minmax(100px,0.85fr)_64px]';

export default function VehicleInventory() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<VehicleList | null>(null);
  const [summary, setSummary] = useState<VehicleSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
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
      setList(records);
      setSummary(totals);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load inventory.');
      setList(null);
    } finally {
      setLoading(false);
    }
  }, [page, query, status]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => clearTimeout(timer);
  }, [load]);
  return (
    <AdminShell active="Vehicles">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">
              Inventory / Vehicle catalogue
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">
              Vehicles
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Create, review and manage Boss Dealer listings and their public availability.
            </p>
          </div>
          <Link
            href="/dev/admin/vehicles/new"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-blue px-5 text-sm font-semibold text-white hover:bg-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
          >
            <Plus size={18} /> Add vehicle
          </Link>
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}{' '}
            <button type="button" className="underline" onClick={() => void load()}>
              Retry
            </button>
          </p>
        )}
        <section
          aria-label="Inventory summary"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
        >
          {metrics.map((label, index) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <span
                className={`mb-4 inline-flex rounded-lg p-2 ${index === 0 ? 'bg-[#e8ecff] text-brand-blue' : 'bg-slate-100 text-slate-600'}`}
              >
                <CarFront size={18} aria-hidden="true" />
              </span>
              <p className="text-xs text-slate-600">{label}</p>
              <p className="mt-1 text-2xl font-extrabold text-brand-navy">
                {summary
                  ? index === 0
                    ? summary.total
                    : summary.counts[label.toUpperCase() as VehicleStatus]
                  : '—'}
              </p>
            </div>
          ))}
        </section>
        <section
          className="rounded-xl border border-slate-200 bg-white shadow-sm"
          aria-labelledby="records-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
            <div>
              <h2 id="records-heading" className="text-lg font-bold text-brand-navy">
                Vehicle records
              </h2>
              <p className="mt-1 text-sm text-slate-500">Inventory list and publication status</p>
            </div>
            <span className="rounded-full bg-[#eef0ff] px-3 py-1 text-xs font-semibold text-brand-blue">
              {list ? `${list.total} records` : 'No live records'}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 border-b border-slate-100 p-5">
            <label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Search vehicles</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Search make, model or stock ID"
                className="h-11 min-w-0 flex-1 bg-transparent outline-none"
              />
            </label>
            {/* <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-500"> */}
            {/* <SlidersHorizontal size={17} aria-hidden="true" /> */}
            <span className="sr-only">Filter status</span>
            <BossSelect
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-16 bg-white outline-none"
            >
              <option value="">All statuses</option>
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {item[0] + item.slice(1).toLowerCase()}
                </option>
              ))}
            </BossSelect>
            {/* </label> */}
            {(query || status) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatus('');
                  setPage(1);
                }}
                className="px-2 text-sm font-semibold text-brand-blue"
              >
                Clear
              </button>
            )}
          </div>
          <div
            className={`hidden gap-4 bg-[#f2f4ff] px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-600 sm:grid ${recordColumns}`}
          >
            <span>Vehicle</span>
            <span>Price</span>
            <span>Status</span>
            <span>Visibility</span>
            <span className="text-right">Actions</span>
          </div>
          {loading ? (
            <p className="p-8 text-sm text-slate-500">Loading vehicles…</p>
          ) : list?.items.length ? (
            <div className="divide-y divide-slate-100">
              {list.items.map((vehicle) => (
                <div
                  key={vehicle.id}
                  className={`grid gap-3 p-5 text-sm sm:items-center sm:gap-4 ${recordColumns}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {vehicle.images[0] ? (
                      <Image
                        src={vehicle.images[0].url}
                        alt=""
                        width={64}
                        height={48}
                        unoptimized
                        className="h-12 w-16 rounded object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-16 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-500">
                        No photo
                      </span>
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/dev/admin/vehicles/${vehicle.id}`}
                        className="font-semibold text-brand-navy hover:text-brand-blue"
                      >
                        {vehicle.year} {vehicle.make} {vehicle.model}
                      </Link>
                      <p className="truncate text-xs text-slate-500" title={vehicle.slug}>
                        {vehicle.slug}
                      </p>
                    </div>
                  </div>
                  <span className="font-semibold">
                    {vehicle.currency} {Number(vehicle.price).toLocaleString()}
                  </span>
                  <span>{vehicle.status}</span>
                  <span>{vehicle.isPublished ? 'Published' : 'Hidden'}</span>
                  <div className="sm:justify-self-end">
                    <VehicleActions vehicle={vehicle} onUpdated={load} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
              <ClipboardCheck className="mb-3 text-brand-blue" size={28} />
              <h3 className="font-semibold text-brand-navy">No vehicles found</h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Try another search or add a new vehicle.
              </p>
              <Link
                href="/dev/admin/vehicles/new"
                className="mt-5 text-sm font-semibold text-brand-blue hover:underline"
              >
                Add a vehicle
              </Link>
            </div>
          )}
          {list && list.total > list.pageSize && (
            <div className="flex justify-end gap-3 border-t p-4 text-sm">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="disabled:opacity-40"
              >
                Previous
              </button>
              <span>
                Page {page} of {Math.ceil(list.total / list.pageSize)}
              </span>
              <button
                disabled={page * list.pageSize >= list.total}
                onClick={() => setPage(page + 1)}
                className="disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
