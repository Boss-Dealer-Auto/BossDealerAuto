'use client';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StaffSession } from './staff-session';
import { BossSelect } from '@/components/shared/boss-select';
import {
  supportInput,
  supportRequest,
  type Contact,
  type Owner,
  type Page,
  type SupportCustomer,
} from '@/lib/support';

export function SupportFeedback({
  loading,
  error,
  refresh,
}: {
  loading: boolean;
  error: string;
  refresh: () => void;
}) {
  return (
    <>
      <StaffSession onChange={refresh} />
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-xs text-slate-400">
          {loading ? 'Loading support records...' : 'Customer support workspace'}
        </p>
        <button
          type="button"
          disabled={loading}
          onClick={refresh}
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}{' '}
          <button type="button" onClick={refresh} className="font-semibold underline">
            Retry
          </button>
        </p>
      )}
    </>
  );
}
export function SupportStats({
  items,
}: {
  items: {
    label: string;
    value: number | undefined;
    href?: string;
    onSelect?: () => void;
    selected?: boolean;
    urgent?: boolean;
  }[];
}) {
  return (
    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
      {items.map((item) => {
        const content = (
          <>
            <span className="text-xs text-slate-500">{item.label}</span>
            <strong
              className={`mt-1 block text-2xl font-semibold tabular-nums ${item.urgent && item.value ? 'text-red-700' : 'text-brand-navy'}`}
            >
              {item.value?.toLocaleString() ?? '-'}
            </strong>
          </>
        );
        const classes = `border-b-2 p-4 text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-blue ${item.selected ? 'border-brand-blue bg-blue-50/70' : 'border-transparent bg-white'} ${item.href || item.onSelect ? 'hover:bg-slate-50' : ''}`;
        return item.href ? (
          <Link key={item.label} href={item.href} className={classes}>
            {content}
          </Link>
        ) : item.onSelect ? (
          <button
            type="button"
            key={item.label}
            aria-pressed={Boolean(item.selected)}
            onClick={item.onSelect}
            className={classes}
          >
            {content}
          </button>
        ) : (
          <div key={item.label} className={classes}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
export function SupportBadge({ status }: { status: string }) {
  const tone = ['URGENT', 'HIGH', 'OVERDUE'].includes(status)
    ? 'bg-red-50 text-red-700'
    : ['RESOLVED', 'COMPLETED'].includes(status)
      ? 'bg-emerald-50 text-emerald-700'
      : ['WAITING_CUSTOMER', 'PENDING'].includes(status)
        ? 'bg-amber-50 text-amber-800'
        : ['CLOSED', 'CANCELLED', 'LOW', 'NORMAL'].includes(status)
          ? 'bg-slate-100 text-slate-600'
          : 'bg-blue-50 text-brand-blue';
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-2 py-1 text-xs font-medium ${tone}`}
    >
      {status
        .toLowerCase()
        .replaceAll('_', ' ')
        .replace(/^./, (char) => char.toUpperCase())}
    </span>
  );
}
export function SupportPagination({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4 text-xs text-slate-500">
      <span>
        {total.toLocaleString()} records · Page {page} of {Math.max(1, Math.ceil(total / 20))}
      </span>
      <div className="flex gap-2">
        {['Previous', 'Next'].map((text, index) => (
          <button
            key={text}
            type="button"
            disabled={index === 0 ? page <= 1 : page * 20 >= total}
            onClick={() => onChange(page + (index === 0 ? -1 : 1))}
            className="min-h-10 rounded-md border border-slate-200 px-3 font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-40"
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
export function CustomerPicker({
  value,
  onChange,
}: {
  value: Contact | null;
  onChange: (customer: Contact | null) => void;
}) {
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<SupportCustomer[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const result = await supportRequest<Page<SupportCustomer>>(
          `customers?search=${encodeURIComponent(search)}&pageSize=20`,
        );
        if (active) setItems(result.items);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not find customers.');
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);
  const options: Contact[] =
    value && !items.some((item) => item.id === value.id) ? [value, ...items] : items;
  return (
    <div className="space-y-2">
      <label className="block text-sm">
        Find customer
        <input
          value={search}
          maxLength={180}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, email or phone"
          className={supportInput}
        />
      </label>
      <label className="block text-sm">
        Customer
        <BossSelect
          required
          value={value?.id ?? ''}
          onChange={(event) =>
            onChange(options.find((item) => item.id === event.target.value) ?? null)
          }
          className={supportInput}
        >
          <option value="">{loading ? 'Searching...' : 'Select customer'}</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.fullName || item.email} ({item.email})
            </option>
          ))}
        </BossSelect>
      </label>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <p className="text-xs text-slate-500">
        Select a verified customer account. Search to find more customers.
      </p>
    </div>
  );
}
export function OwnerPicker({
  value,
  onChange,
  owners,
}: {
  value: string;
  onChange: (value: string) => void;
  owners: Owner[];
}) {
  return (
    <label className="block text-sm">
      Assigned staff
      <BossSelect
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={supportInput}
      >
        <option value="">Unassigned</option>
        {owners.map((owner) => (
          <option key={owner.id} value={owner.id}>
            {owner.fullName}
          </option>
        ))}
      </BossSelect>
    </label>
  );
}
