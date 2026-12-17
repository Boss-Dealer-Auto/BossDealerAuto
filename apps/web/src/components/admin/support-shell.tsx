import Link from 'next/link';
import { AdminShell } from '@/components/layout/admin-shell';
import type { ComponentType, ReactNode } from 'react';

const tabs = [
  { key: 'customers', label: 'Customers', href: '/dev/admin/support' },
  { key: 'followups', label: 'Follow-ups', href: '/dev/admin/support/follow-ups' },
  { key: 'cases', label: 'Support cases', href: '/dev/admin/support/cases' },
  { key: 'aftersales', label: 'After-sales', href: '/dev/admin/support/after-sales' },
] as const;
type Section = (typeof tabs)[number]['key'];

export function SupportShell({
  title,
  description,
  current,
  children,
}: {
  title: string;
  description: string;
  current: Section;
  children: ReactNode;
}) {
  return (
    <AdminShell active="Customer support">
      <div className="space-y-5">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </header>
        <nav
          aria-label="Customer support sections"
          className="grid grid-cols-2 gap-1 sm:flex border-b border-slate-200"
        >
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={current === tab.key ? 'page' : undefined}
              className={`whitespace-nowrap rounded-t-md px-3 py-3 text-center text-xs font-medium sm:text-sm ${current === tab.key ? 'border-b-2 border-brand-blue text-brand-blue' : 'text-slate-500 hover:text-brand-navy'}`}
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

export function SupportEmpty({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center rounded-lg bg-white px-6 text-center">
      <Icon size={27} className="text-slate-300" />
      <h2 className="mt-3 text-sm font-semibold text-brand-navy">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}
