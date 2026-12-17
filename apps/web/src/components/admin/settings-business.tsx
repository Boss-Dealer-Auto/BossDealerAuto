'use client';
import { useCallback, useEffect, useState } from 'react';
import { Building2, Info } from 'lucide-react';
import { SettingsPage } from '@/components/admin/settings-preview';
import { settingsRequest, type BusinessProfile, type SettingHistory } from '@/lib/settings';
import { adminRequest, type StaffAccount } from '@/lib/admin-foundation';

type Field = Exclude<keyof BusinessProfile, 'socialLinks' | 'configured' | 'updatedAt'>;
const fields: {
  key: Field;
  label: string;
  description: string;
  maxLength: number;
  type?: string;
}[] = [
  {
    key: 'businessName',
    label: 'Business name',
    description: 'The legal or trading name shown in customer communications.',
    maxLength: 180,
  },
  {
    key: 'supportEmail',
    label: 'Support email',
    description: 'Contact address for customer questions and follow-ups.',
    maxLength: 254,
    type: 'email',
  },
  {
    key: 'contactPhone',
    label: 'Contact phone',
    description: 'Main business telephone number.',
    maxLength: 40,
    type: 'tel',
  },
  {
    key: 'officeAddress',
    label: 'Office address',
    description: 'Physical address shown to customers when applicable.',
    maxLength: 500,
  },
  {
    key: 'businessHours',
    label: 'Business hours',
    description: 'Availability for calls, visits, and customer support.',
    maxLength: 500,
  },
  {
    key: 'websiteUrl',
    label: 'Website',
    description: 'Approved public website (HTTPS).',
    maxLength: 2000,
    type: 'url',
  },
];
const empty: BusinessProfile = {
  businessName: null,
  supportEmail: null,
  contactPhone: null,
  officeAddress: null,
  businessHours: null,
  websiteUrl: null,
  socialLinks: [],
  configured: false,
  updatedAt: null,
};
function changedFields(oldValue: unknown, newValue: unknown) {
  if (!oldValue || typeof oldValue !== 'object' || !newValue || typeof newValue !== 'object')
    return 'Business profile updated';
  const before = oldValue as Record<string, unknown>,
    after = newValue as Record<string, unknown>;
  const changed = Object.keys(after).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
  return changed.length
    ? changed
        .map(
          (key) =>
            fields.find((field) => field.key === key)?.label ??
            (key === 'socialLinks' ? 'Social links' : key),
        )
        .join(', ')
    : 'Business profile updated';
}
export function SettingsBusinessScreen() {
  const [saved, setSaved] = useState<BusinessProfile | null>(null);
  const [form, setForm] = useState<BusinessProfile>(empty);
  const [links, setLinks] = useState('');
  const [editable, setEditable] = useState(false);
  const [history, setHistory] = useState<SettingHistory | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profile, account] = await Promise.all([
        settingsRequest<BusinessProfile>('/business'),
        adminRequest<StaffAccount>('auth/me'),
      ]);
      setSaved(profile);
      setForm(profile);
      setLinks(profile.socialLinks.join('\n'));
      const canEdit = account.roles.some((role) => role.code === 'super_admin');
      setEditable(canEdit);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load business profile');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    if (!editable) return;
    let active = true;
    void settingsRequest<SettingHistory>(`/history?page=${historyPage}&pageSize=10`)
      .then((changes) => {
        if (active) setHistory(changes);
      })
      .catch((cause) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'Could not load change history');
      });
    return () => {
      active = false;
    };
  }, [editable, historyPage, saved?.updatedAt]);
  const update = (field: Field, value: string) =>
    setForm((previous) => ({ ...previous, [field]: value }));
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading || !editable || !saved) return;
    const socialLinks = links
      .split(/\r?\n/)
      .map((link) => link.trim())
      .filter(Boolean);
    if (socialLinks.length > 8 || socialLinks.some((link) => !/^https:\/\/[^\s]+$/i.test(link))) {
      setError('Use up to eight HTTPS social links, one per line.');
      return;
    }
    const changes = Object.fromEntries(fields.map(({ key }) => [key, form[key]?.trim() || null]));
    if (
      saved &&
      fields.every(({ key }) => changes[key] === saved[key]) &&
      JSON.stringify(socialLinks) === JSON.stringify(saved.socialLinks)
    ) {
      setNotice('No changes to save.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await settingsRequest<BusinessProfile>('/business', {
        method: 'PATCH',
        body: JSON.stringify({ ...changes, socialLinks }),
      });
      await load();
      setNotice('Business profile saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save business profile');
    } finally {
      setSaving(false);
    }
  }
  return (
    <SettingsPage
      current="business"
      title="Business profile"
      description="Keep the company details customers and staff rely on in one place."
    >
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}{' '}
          <button className="underline" onClick={() => void load()}>
            Retry
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
          {notice}
        </p>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
            <Building2 size={20} className="text-brand-blue" /> Company information
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {loading
              ? 'Loading saved details…'
              : saved?.updatedAt
                ? `Last updated ${new Date(saved.updatedAt).toLocaleString()}`
                : 'No business profile saved yet.'}
          </p>
          <form onSubmit={(e) => void save(e)} className="mt-5 grid gap-x-5 sm:grid-cols-2">
            {fields.map(({ key, label, description, maxLength, type }) => (
              <label
                key={key}
                className="block border-b border-slate-100 py-4 text-sm font-semibold text-brand-navy"
              >
                {label}
                <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
                  {description}
                </span>
                <input
                  value={form[key] ?? ''}
                  onChange={(e) => update(key, e.target.value)}
                  disabled={!editable || loading || saving}
                  maxLength={maxLength}
                  type={type ?? 'text'}
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 font-normal disabled:bg-slate-50"
                />
              </label>
            ))}
            <label className="block py-4 text-sm font-semibold sm:col-span-2 text-brand-navy">
              Social links
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Up to eight HTTPS URLs, one per line.
              </span>
              <textarea
                value={links}
                onChange={(e) => setLinks(e.target.value)}
                disabled={!editable || loading || saving}
                rows={4}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3 font-normal disabled:bg-slate-50"
              />
            </label>
            {editable && (
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button
                  type="button"
                  disabled={saving || loading || !saved}
                  onClick={() => {
                    if (saved) {
                      setForm(saved);
                      setLinks(saved.socialLinks.join('\n'));
                      setError('');
                      setNotice('Changes discarded.');
                    }
                  }}
                  className="mt-4 min-h-11 rounded-md border border-slate-200 px-4 text-sm font-medium text-slate-600 disabled:opacity-50"
                >
                  Discard changes
                </button>
                <button
                  type="submit"
                  disabled={saving || loading}
                  className="mt-4 rounded-lg bg-brand-navy hover:bg-brand-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save business profile'}
                </button>
              </div>
            )}
          </form>
        </section>
        <aside className="space-y-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <Info size={20} className="text-brand-blue" />
            <h2 className="mt-3 font-bold text-brand-navy">Profile access</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {editable
                ? 'Only Super Admin can change these details. Every saved change appears in the history below.'
                : 'You can view these details. Super Admin manages changes.'}
            </p>
          </div>
          {editable && (
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="font-bold text-brand-navy">Change history</h2>
              {history?.items.length ? (
                <ol className="mt-4 space-y-4">
                  {history.items.map((entry) => (
                    <li key={entry.id} className="border-t border-slate-100 pt-3 text-sm">
                      <p className="font-semibold text-brand-navy">
                        {entry.actor?.fullName ?? 'Former staff'}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {changedFields(entry.oldValues, entry.newValues)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No changes recorded yet.</p>
              )}
              {history && history.total > history.pageSize && (
                <div className="mt-4 flex justify-between gap-3 text-sm">
                  <button
                    disabled={historyPage <= 1}
                    onClick={() => setHistoryPage((n) => n - 1)}
                    className="disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span>Page {historyPage}</span>
                  <button
                    disabled={historyPage * history.pageSize >= history.total}
                    onClick={() => setHistoryPage((n) => n + 1)}
                    className="disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </SettingsPage>
  );
}
