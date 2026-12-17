'use client';
import { OperationsStatusBadge, importBudget } from '@/components/admin/operations-presentation';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/layout/admin-shell';
import { ImportTabs, importStages } from '@/components/admin/import-flow';
import { importsRequest, type ImportRequest } from '@/lib/imports';

export function ImportRecord({ id, mode }: { id?: string; mode: 'detail' | 'status' }) {
  const [record, setRecord] = useState<ImportRequest | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      setRecord(await importsRequest<ImportRequest>(`/${encodeURIComponent(id)}`));
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load request');
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const index = record ? importStages.findIndex((stage) => stage.code === record.status) : -1;
  const next = importStages[index + 1];
  const save = async () => {
    if (saving || !id || !next) return;
    setSaving(true);
    try {
      await importsRequest(`/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next.code, ...(note.trim() ? { note: note.trim() } : {}) }),
      });
      setNote('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update status');
    } finally {
      setSaving(false);
    }
  };
  const fields = record
    ? [
        ['Reference', record.reference],
        ['Customer', record.customerName],
        ['Phone', record.phone],
        ['Email', record.email],
        ['Location', record.location],
        ['Preferred make', record.preferredMake],
        ['Preferred model', record.preferredModel],
        ['Year range', [record.yearMin, record.yearMax].filter(Boolean).join(' – ')],
        ['Condition', record.condition],
        ['Budget range', importBudget(record.budgetMin, record.budgetMax, record.currency)],
        ['Colour', record.preferredColour],
        ['Preferred country', record.preferredCountry],
      ]
    : [];
  return (
    <AdminShell active="Import requests">
      <div className="space-y-5">
        <div>
          <Link href="/dev/admin/import-requests" className="text-sm font-semibold text-brand-blue">
            ← Import requests
          </Link>
          <p className="mt-5 text-xs font-medium text-slate-400">
            Import desk / {mode === 'detail' ? 'Request detail' : 'Progress'}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-brand-navy">
            {mode === 'detail' ? 'Request detail' : 'Status management'}
          </h1>
        </div>
        <ImportTabs current={mode} id={id} />
        {!id && (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Select a request from the queue first.
          </p>
        )}
        {loading && <p className="text-sm text-slate-500">Loading request…</p>}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}{' '}
            <button onClick={() => void load()} className="underline">
              Retry
            </button>
          </p>
        )}
        {record && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold text-brand-navy">
                {record.preferredMake} {record.preferredModel}
              </h2>
              <OperationsStatusBadge status={record.status} />
              <span className="text-xs text-slate-400">{record.reference}</span>
            </div>
            <Link
              href={`/dev/admin/import-requests/assignment?id=${record.id}`}
              className="inline-flex min-h-10 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-brand-blue hover:bg-slate-50"
            >
              {record.assignedTo?.fullName
                ? `Owner: ${record.assignedTo.fullName}`
                : record.assignedToId
                  ? 'Manage assigned owner'
                  : 'Assign an owner'}{' '}
              →
            </Link>
          </div>
        )}
        {record && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
            <div className="space-y-5">
              {mode === 'detail' && (
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="text-sm font-semibold text-brand-navy">Customer request</h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {fields.map(([label, value]) => (
                      <div key={label} className="border-b border-slate-100 pb-3">
                        <p className="text-xs text-slate-500">{label}</p>
                        <p className="mt-1 break-words text-sm font-medium text-brand-navy">
                          {value || '-'}
                        </p>
                      </div>
                    ))}
                  </div>
                  <h3 className="mt-6 text-sm font-bold text-brand-navy">Customer notes</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    {record.notes || 'No customer notes.'}
                  </p>
                </section>
              )}
              <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-brand-navy">Activity history</h2>
                {record.history?.length ? (
                  <ol className="mt-4 space-y-4">
                    {record.history.map((entry) => (
                      <li key={entry.id} className="border-b border-slate-100 pb-4 text-sm">
                        <p className="font-semibold text-brand-navy">
                          {importStages.find((stage) => stage.code === entry.toStatus)?.label}
                        </p>
                        <p className="text-slate-500">
                          {new Date(entry.createdAt).toLocaleString()} ·{' '}
                          {entry.changedBy?.fullName ?? 'System'}
                        </p>
                        {entry.note && <p className="mt-1 text-slate-600">{entry.note}</p>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">No status changes recorded yet.</p>
                )}
              </section>
            </div>
            <aside className="h-fit space-y-5">
              <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-brand-navy">Import progress</h2>
                <ol className="mt-5 space-y-3">
                  {importStages.map((stage, stageIndex) => (
                    <li
                      key={stage.code}
                      aria-current={stageIndex === index ? 'step' : undefined}
                      className={`rounded-md px-3 py-2 text-sm ${stageIndex === index ? 'bg-blue-50 font-semibold text-brand-blue' : stageIndex < index ? 'text-slate-600' : 'text-slate-400'}`}
                    >
                      {stageIndex + 1}. {stage.label}
                    </li>
                  ))}
                </ol>
                {mode === 'detail' && (
                  <Link
                    href={`/dev/admin/import-requests/status?id=${record.id}`}
                    className="mt-5 inline-block text-sm font-semibold text-brand-blue"
                  >
                    Manage status →
                  </Link>
                )}
              </section>
              {mode === 'status' && (
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="text-sm font-semibold text-brand-navy">Record a status change</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    {next ? `Next stage: ${next.label}` : 'This request has reached delivery.'}
                  </p>
                  <label className="mt-5 block text-sm font-semibold text-brand-navy">
                    Internal note
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={5000}
                      rows={4}
                      placeholder="Describe what changed"
                      className="mt-2 w-full rounded-lg border border-slate-200 p-3 font-normal"
                    />
                  </label>
                  <button
                    disabled={!next || saving}
                    onClick={() => void save()}
                    className="mt-4 h-11 w-full rounded-lg bg-brand-navy hover:bg-brand-blue text-sm font-bold text-white disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save status update'}
                  </button>
                </section>
              )}
            </aside>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
