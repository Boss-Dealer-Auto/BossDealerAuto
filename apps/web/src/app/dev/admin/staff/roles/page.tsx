'use client';
import { useCallback, useEffect, useState } from 'react';
import { StaffPage, StaffTabs } from '@/components/admin/staff-preview';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest, getStaffToken, type StaffRole } from '@/lib/admin-foundation';

export default function Page() {
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState('');
  const load = useCallback(async () => {
    if (!getStaffToken()) {
      setRoles([]);
      return;
    }
    try {
      setError('');
      setRoles(await adminRequest<StaffRole[]>('admin/roles'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load roles.');
    }
  }, []);
  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load, revision]);
  const capabilities = [
    ...new Set(roles.flatMap((role) => role.permissions.map((x) => x.permission.code))),
  ]
    .sort()
    .filter((code) => code.includes(filter.toLowerCase()));
  return (
    <StaffPage
      title="Roles & Permissions"
      description="Review roles and effective capabilities from the server."
    >
      <StaffTabs current="roles" />
      <StaffSession onChange={() => setRevision((x) => x + 1)} />
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        {roles.map((role) => (
          <article key={role.id} className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-brand-blue">
              {role.code.replaceAll('_', ' ')}
            </p>
            <h2 className="mt-2 text-base font-semibold text-brand-navy">{role.name}</h2>
            <p className="mt-5 text-sm text-slate-500">
              {role.permissions.length} capabilities assigned
            </p>
          </article>
        ))}
      </div>
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap justify-between gap-3 p-5">
          <h2 className="font-bold text-brand-navy">Capability matrix</h2>
          <input
            aria-label="Filter capabilities"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter capabilities"
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-5 py-4">Capability</th>
                {roles.map((x) => (
                  <th key={x.id} className="px-5 py-4">
                    {x.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {capabilities.map((code) => (
                <tr key={code} className="border-t border-slate-100">
                  <th scope="row" className="px-5 py-4 font-semibold text-brand-navy">
                    {code}
                  </th>
                  {roles.map((role) => (
                    <td key={role.id} className="px-5 py-4">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${role.permissions.some((x) => x.permission.code === code) ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
                      >
                        {role.permissions.some((x) => x.permission.code === code)
                          ? 'Allowed'
                          : 'Restricted'}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!roles.length && (
            <p className="p-8 text-center text-sm text-slate-500">
              Connect a staff session to review roles.
            </p>
          )}
        </div>
      </section>
    </StaffPage>
  );
}
