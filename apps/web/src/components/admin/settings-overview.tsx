'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, FileInput, LockKeyhole, Settings2 } from 'lucide-react';
import { SettingsPage } from '@/components/admin/settings-preview';
import { settingsRequest, type SettingsOverview } from '@/lib/settings';

const tiles = [
  {
    title: 'Business profile',
    description: 'Company identity, contact information, and public-facing details.',
    href: '/dev/admin/settings/business',
    icon: Building2,
    section: 'business',
  },
  {
    title: 'Import operations',
    description: 'Review request handling and milestone configuration.',
    href: '/dev/admin/settings/imports',
    icon: FileInput,
    section: 'imports',
  },
  {
    title: 'Account security',
    description: 'Change your password, verification method, and active sessions.',
    href: '/dev/admin/security',
    icon: LockKeyhole,
    section: 'security',
  },
] as const;
export function SettingsOverviewScreen() {
  const [data, setData] = useState<SettingsOverview | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    void settingsRequest<SettingsOverview>()
      .then((value) => {
        if (active) { setData(value); setError(''); }
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load settings');
      });
    return () => {
      active = false;
    };
  }, [revision]);
  return (
    <SettingsPage
      current="overview"
      title="Platform settings"
      description="Review the settings that shape the Boss Dealer staff workspace."
    >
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
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 text-sm text-brand-navy">
        <Settings2 size={18} className="mr-2 inline-block text-brand-blue" />
        Business details, operational policies and your account security.
      </div>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Settings sections">
        {tiles.map(({ title, description, href, icon: Icon, section }) => (
          <Link
            key={title}
            href={href}
            className="group flex flex-col rounded-lg border border-slate-200 bg-white p-5 transition hover:border-brand-blue/40 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue"
          >
            <span className="w-fit rounded-lg bg-[#e8ecff] p-2.5 text-brand-blue">
              <Icon size={21} />
            </span>
            <h2 className="mt-3 text-sm font-semibold text-brand-navy">{title}</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{description}</p>
            {section !== 'security' && (
              <span className="mt-3 text-xs text-slate-500">
                {data
                  ? data[section].configured
                    ? 'Configured'
                    : 'Not configured'
                  : 'Loading status…'}
              </span>
            )}
            <span className="mt-4 flex items-center gap-2 text-sm font-semibold text-brand-blue">
              Open section <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </section>
    </SettingsPage>
  );
}
