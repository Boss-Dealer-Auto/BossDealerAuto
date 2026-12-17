'use client';

import { BossSelect } from '@/components/shared/boss-select';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/layout/admin-shell';
import { ImportTabs } from '@/components/admin/import-flow';
import { importsRequest, type ImportRequest, type ImportStaff } from '@/lib/imports';

export function ImportAssignmentScreen({ id }: { id?: string }) {
  const [record, setRecord] = useState<ImportRequest | null>(null);
  const [staff, setStaff] = useState<ImportStaff[]>([]);
  const [staffId, setStaffId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [request, eligible] = await Promise.all([
        importsRequest<ImportRequest>(`/${encodeURIComponent(id)}`),
        importsRequest<ImportStaff[]>('/eligible-staff'),
      ]);
      setRecord(request);
      setStaff(eligible);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load assignment');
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
  async function save() {
    if (saving || !record || !staffId || note.trim().length < 3) return;
    setSaving(true);
    try {
      await importsRequest(`/${encodeURIComponent(record.id)}/assign`, {
        method: 'POST',
        body: JSON.stringify({ staffId, note: note.trim(), expectedOwnerId: record.assignedToId }),
      });
      setStaffId('');
      setNote('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save assignment');
    } finally {
      setSaving(false);
    }
  }
  return (
    <AdminShell active="Import requests">
      <div className="space-y-5">
        <div>
          <Link href="/dev/admin/import-requests" className="text-sm font-semibold text-brand-blue">
            ← Import requests
          </Link>
          <p className="mt-5 text-xs font-medium text-slate-400">Import desk / Ownership</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-brand-navy">
            Assign a request
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Give a request a clear owner and record why it changes hands.
          </p>
        </div>
        <ImportTabs current="assignment" id={id} />
        {!id && (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Select a request from the queue first.
          </p>
        )}
        {loading && <p className="text-sm text-slate-500">Loading request.</p>}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}{' '}
            <button onClick={() => void load()} className="underline">
              Retry
            </button>
          </p>
        )}
        {record && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
            <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-brand-navy">Assignment details</h2>
              <div className="mt-6 grid gap-5">
                <label className="text-sm font-semibold text-brand-navy">
                  Request
                  <input
                    disabled
                    value={`${record.reference} · ${record.customerName}`}
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-normal"
                  />
                </label>
                <label className="text-sm font-semibold text-brand-navy">
                  Current owner
                  <input
                    disabled
                    value={record.assignedTo?.fullName ?? 'Unassigned'}
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-normal"
                  />
                </label>
                <label className="text-sm font-semibold text-brand-navy">
                  Assign to
                  <BossSelect
                    aria-label="Assign to staff member"
                    disabled={saving}
                    value={staffId}
                    onChange={(event) => setStaffId(event.target.value)}
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 font-normal"
                  >
                    <option value="">Choose an eligible staff member</option>
                    {staff
                      .filter((person) => person.id !== record.assignedToId)
                      .map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.fullName} ({person.email})
                        </option>
                      ))}
                  </BossSelect>
                </label>
                <label className="text-sm font-semibold text-brand-navy">
                  Assignment note
                  <textarea
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    minLength={3}
                    maxLength={2000}
                    rows={4}
                    placeholder="Reason for assignment or handover"
                    className="mt-2 w-full rounded-lg border border-slate-200 p-3 font-normal"
                  />
                </label>
                <div className="flex justify-end gap-3">
                  <Link
                    href="/dev/admin/import-requests"
                    className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-brand-navy"
                  >
                    Back to queue
                  </Link>
                  <button
                    disabled={saving || !staffId || note.trim().length < 3}
                    onClick={() => void save()}
                    className="rounded-lg bg-brand-navy hover:bg-brand-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save assignment'}
                  </button>
                </div>
              </div>
            </section>
            <aside className="h-fit rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-brand-navy">Handover history</h2>
              {record.assignments?.length ? (
                <ol className="mt-5 space-y-4">
                  {record.assignments.map((entry) => (
                    <li key={entry.id} className="border-b border-slate-100 pb-4 text-sm">
                      <p className="font-semibold text-brand-navy">
                        {entry.fromUser?.fullName ?? 'Unassigned'} → {entry.toUser.fullName}
                      </p>
                      <p className="mt-1 text-slate-500">
                        {new Date(entry.createdAt).toLocaleString()} · by{' '}
                        {entry.assignedBy?.fullName ?? 'Former staff'}
                      </p>
                      <p className="mt-2 text-slate-600">{entry.note}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-5 text-sm text-slate-500">No assignments recorded yet.</p>
              )}
            </aside>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
