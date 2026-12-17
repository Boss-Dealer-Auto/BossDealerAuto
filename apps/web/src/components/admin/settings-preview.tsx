import Link from 'next/link';
import { AdminShell } from '@/components/layout/admin-shell';
import type { ReactNode } from 'react';

const sections = [
  { href: '/dev/admin/settings', label: 'Overview', key: 'overview' },
  { href: '/dev/admin/settings/business', label: 'Business profile', key: 'business' },
  { href: '/dev/admin/settings/imports', label: 'Import operations', key: 'imports' },
  { href: '/dev/admin/security', label: 'Account security', key: 'security' },
] as const;

export function SettingsPage({
  title,
  description,
  current,
  children,
}: {
  title: string;
  description: string;
  current: 'overview' | 'business' | 'imports' | 'security';
  children: ReactNode;
}) {
  return (
    <AdminShell role={current === 'security' ? undefined : 'super-admin'} active="Settings">
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </header>
        <nav
          aria-label="Platform settings"
          className="grid grid-cols-2 gap-1 sm:flex border-b border-slate-200"
        >
          {sections.map((section) => (
            <Link
              key={section.key}
              href={section.href}
              aria-current={current === section.key ? 'page' : undefined}
              className={`whitespace-nowrap px-3 py-3 text-center text-xs font-medium sm:text-sm ${current === section.key ? 'border-b-2 border-brand-blue text-brand-blue' : 'text-slate-500 hover:text-brand-navy'}`}
            >
              {section.label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </AdminShell>
  );
}

export function SettingPreview({
  label,
  description,
  value = 'Not configured',
}: {
  label: string;
  description: string;
  value?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 py-4 last:border-0">
      <div className="max-w-lg">
        <h3 className="text-sm font-semibold text-brand-navy">{label}</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
      </div>
      <span className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
        {value}
      </span>
    </div>
  );
}
