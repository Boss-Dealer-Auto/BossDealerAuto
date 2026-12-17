import Link from 'next/link';
import { AdminShell } from '@/components/layout/admin-shell';
import type { ReactNode } from 'react';

const tabs = [
  { key: 'overview', label: 'Overview', href: '/dev/admin/reports' },
  { key: 'inventory', label: 'Inventory', href: '/dev/admin/reports/inventory' },
  { key: 'leads', label: 'Leads & sales', href: '/dev/admin/reports/leads' },
  { key: 'imports', label: 'Imports', href: '/dev/admin/reports/imports' },
] as const;
export type ReportSection = (typeof tabs)[number]['key'];

export function ReportsShell({
  title,
  description,
  current,
  children,
}: {
  title: string;
  description: string;
  current: ReportSection;
  children: ReactNode;
}) {
  return (
    <AdminShell role="super-admin" active="Reports & analytics">
      <div className="space-y-5">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </header>
        <nav
          aria-label="Reports"
          className="grid grid-cols-2 gap-1 sm:flex border-b border-slate-200"
        >
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={current === tab.key ? 'page' : undefined}
              className={`whitespace-nowrap px-3 py-3 text-center text-xs font-medium sm:text-sm ${current === tab.key ? 'border-b-2 border-brand-blue text-brand-blue' : 'text-slate-500 hover:text-brand-navy'}`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </AdminShell>
  );
}

export function ReportMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | null;
  hint?: string;
}) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-brand-navy">
        {value === null ? '—' : value.toLocaleString()}
      </p>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </article>
  );
}

export function ReportPending({ title, description }: { title: string; description: string }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold text-brand-navy">{title}</h2>
      <div className="mt-5 flex min-h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-[#fafbff] p-6 text-center text-sm leading-6 text-slate-500">
        {description}
      </div>
    </section>
  );
}
