'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock3, FileInput, Info } from 'lucide-react';
import { SettingsPage, SettingPreview } from '@/components/admin/settings-preview';
import { settingsRequest, type ImportSettings } from '@/lib/settings';

export function SettingsImportsScreen() {
  const [data, setData] = useState<ImportSettings | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    void settingsRequest<ImportSettings>('/imports')
      .then((value) => {
        if (active) { setData(value); setError(''); }
      })
      .catch((cause) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'Could not load import settings');
      });
    return () => {
      active = false;
    };
  }, [revision]);
  const value = (entry: string | number | null | undefined, suffix = '') =>
    !data
      ? error
        ? 'Unavailable'
        : 'Loading...'
      : entry === null || entry === undefined
        ? 'Not configured'
        : `${entry}${suffix}`;
  return (
    <SettingsPage
      current="imports"
      title="Import operations settings"
      description="Review the rules the import desk will use to handle requests and customer updates."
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
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
        <div className="space-y-5">
          <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
              <FileInput size={20} className="text-brand-blue" /> Request handling
            </h2>
            <div className="mt-4">
              <SettingPreview
                label="New request routing"
                description="How new import submissions reach the right team."
                value={value(data?.newRequestRouting)}
              />
              <SettingPreview
                label="Assignment policy"
                description="Who can assign and reassign staff ownership."
                value={value(data?.assignmentPolicy)}
              />
              <SettingPreview
                label="Customer notifications"
                description="Which milestone changes should trigger a customer update."
                value={value(data?.customerNotifications)}
              />
            </div>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
              <Clock3 size={20} className="text-brand-blue" /> Response targets
            </h2>
            <div className="mt-4">
              <SettingPreview
                label="First response target"
                description="Time allowed before a new request needs attention."
                value={value(data?.firstResponseTargetHours, ' hours')}
              />
              <SettingPreview
                label="Follow-up interval"
                description="When an in-progress request should be reviewed again."
                value={value(data?.followUpIntervalHours, ' hours')}
              />
              <SettingPreview
                label="Escalation rules"
                description="When overdue work should be raised to a supervisor."
                value={value(data?.escalationRules)}
              />
            </div>
          </section>
        </div>
        <aside className="h-fit rounded-lg border border-slate-200 bg-white p-5">
          <Info size={20} className="text-brand-blue" />
          <h2 className="mt-3 font-bold text-brand-navy">
            {!data
              ? error
                ? 'Configuration unavailable'
                : 'Loading configuration'
              : data.configured
                ? 'Current configuration'
                : 'Operational policy pending'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {!data
              ? 'Saved policy details will appear here after loading.'
              : data.configured
                ? data.operational
                  ? 'The import operations configuration is active.'
                  : 'Configuration is saved but not active.'
                : 'No response times, notification triggers, or routing rules have been configured in the API. The import desk can still manage request assignments and statuses.'}
          </p>
          <Link
            href="/dev/admin/import-requests"
            className="mt-4 inline-block text-sm font-semibold text-brand-blue hover:underline"
          >
            View import requests
          </Link>
        </aside>
      </div>
    </SettingsPage>
  );
}
