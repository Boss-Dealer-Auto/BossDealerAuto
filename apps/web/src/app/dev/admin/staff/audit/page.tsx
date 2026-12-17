'use client';
import { useCallback, useEffect, useState } from 'react';
import { StaffPage, StaffTabs } from '@/components/admin/staff-preview';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest, getStaffToken, type AuditList } from '@/lib/admin-foundation';

export default function Page() {
  const [list, setList] = useState<AuditList | null>(null);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!getStaffToken()) {
      setList(null);
      return;
    }
    try {
      setError('');
      setList(await adminRequest<AuditList>(`admin/audit-logs?page=${page}&pageSize=20`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load audit history.');
    }
  }, [page]);
  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load, revision]);
  return (
    <StaffPage
      title="Administrative Audit History"
      description="Review recorded administrative changes and staff access events."
    >
      <StaffTabs current="audit" />
      <StaffSession onChange={() => setRevision((x) => x + 1)} />
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <h2 className="text-sm font-semibold text-brand-navy">Activity log</h2>
          <p className="mt-1 text-sm text-slate-500">
            Actor, action, affected record, and timestamp
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-4">When</th>
                <th className="p-4">Actor</th>
                <th className="p-4">Action</th>
                <th className="p-4">Record</th>
              </tr>
            </thead>
            <tbody>
              {list?.items.map((entry) => (
                <tr key={entry.id} className="border-t border-slate-100">
                  <td className="p-4 text-slate-600">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className="p-4 font-semibold text-brand-navy">
                    {entry.actor?.fullName ?? 'System'}
                  </td>
                  <td className="p-4">{entry.action}</td>
                  <td className="p-4 text-xs text-slate-500">
                    {entry.entityType} · {entry.entityId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list?.items.length && (
            <p className="p-8 text-center text-sm text-slate-500">
              {getStaffToken()
                ? 'No audit events found.'
                : 'Connect a Super Admin session to view audit events.'}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 p-4 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="disabled:opacity-40"
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            disabled={!list || page * list.pageSize >= list.total}
            onClick={() => setPage(page + 1)}
            className="disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </section>
    </StaffPage>
  );
}
