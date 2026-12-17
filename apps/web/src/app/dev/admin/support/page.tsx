'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Users } from 'lucide-react';
import { SupportShell, SupportEmpty } from '@/components/admin/support-shell';
import {
  SupportFeedback,
  SupportStats,
  SupportPagination,
} from '@/components/admin/support-controls';
import {
  supportInput,
  supportButton,
  useSupportData,
  type Page as PageData,
  type SupportCustomer,
} from '@/lib/support';

export default function Page() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const state = useSupportData<PageData<SupportCustomer>>(
    `customers?page=${page}&search=${encodeURIComponent(filter)}`,
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setFilter(search);
  }
  return (
    <SupportShell
      current="customers"
      title="Customer directory"
      description="Customer accounts and their linked enquiries, requests and support records."
    >
      <SupportFeedback {...state} />
      <SupportStats
        items={[
          { label: 'Customer records', value: state.summary?.customers },
          {
            label: 'Open support cases',
            value: state.summary?.openCases,
            href: '/dev/admin/support/cases',
          },
          {
            label: 'Follow-ups due today',
            value: state.summary?.dueToday,
            href: '/dev/admin/support/follow-ups',
          },
        ]}
      />
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Customers</h2>
          <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3">
            <label className="min-w-0 basis-full text-sm sm:flex-1 sm:basis-auto">
              Search customers
              <input
                value={search}
                maxLength={180}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, email or phone"
                className={supportInput}
              />
            </label>
            <button className={supportButton}>Search</button>
          </form>
        </div>
        {state.loading ? (
          <p role="status" className="p-8 text-sm text-slate-500">
            Loading customers...
          </p>
        ) : state.data?.items.length ? (
          <>
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_100px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500 xl:grid"
            >
              <span>Customer</span>
              <span>Contact</span>
              <span>Linked records</span>
              <span>Updated</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {state.data.items.map((customer) => (
                <li
                  key={customer.id}
                  className="grid grid-cols-2 gap-4 p-5 text-sm hover:bg-slate-50/60 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_100px] xl:items-center"
                >
                  <div className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1">
                    <span
                      aria-hidden="true"
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-brand-navy"
                    >
                      {(customer.fullName || customer.email).trim().slice(0, 1).toUpperCase()}
                    </span>
                    <Link
                      href={`/dev/admin/support/profile?id=${customer.id}`}
                      className="break-words font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                    >
                      {customer.fullName || customer.email}
                    </Link>
                  </div>
                  <div className="col-span-2 min-w-0 text-xs xl:col-span-1">
                    <a
                      href={`mailto:${customer.email}`}
                      className="break-words text-brand-blue hover:underline"
                    >
                      {customer.email}
                    </a>
                    {customer.phone ? (
                      <a
                        href={`tel:${customer.phone}`}
                        className="mt-1 block text-slate-500 hover:text-brand-blue"
                      >
                        {customer.phone}
                      </a>
                    ) : (
                      <p className="mt-1 text-slate-400">No phone provided</p>
                    )}
                  </div>
                  <div className="text-xs leading-6 text-slate-500">
                    {customer._count.leads} enquiries · {customer._count.sellRequests} sell ·{' '}
                    {customer._count.importRequests} imports
                    <p>
                      {customer._count.supportCases} cases · {customer._count.supportFollowUps}{' '}
                      follow-ups
                    </p>
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                      Account updated
                    </span>
                    <time dateTime={customer.updatedAt} className="text-xs text-slate-400">
                      {new Date(customer.updatedAt).toLocaleDateString('en-GB', {
                        timeZone: 'Africa/Lagos',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="p-5">
            <SupportEmpty
              icon={Users}
              title={
                state.error
                  ? 'Customer records unavailable'
                  : filter
                    ? 'No matching customers'
                    : 'No customer accounts yet'
              }
              description={
                state.error
                  ? 'Retry loading the directory to continue.'
                  : filter
                    ? 'Try another search or clear the filter.'
                    : 'Verified customer accounts and their linked records will appear here.'
              }
            />
          </div>
        )}
        {filter && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilter('');
              setPage(1);
            }}
            className="m-5 min-h-10 text-xs font-semibold text-brand-blue"
          >
            Clear search
          </button>
        )}
        {state.data && (
          <SupportPagination page={page} total={state.data.total} onChange={setPage} />
        )}
      </section>
    </SupportShell>
  );
}
