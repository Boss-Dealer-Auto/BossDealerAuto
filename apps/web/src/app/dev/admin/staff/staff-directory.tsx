'use client';

import { BossSelect } from '@/components/shared/boss-select';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, UserPlus } from 'lucide-react';
import { StaffSession } from '@/components/admin/staff-session';
import {
  adminRequest,
  getStaffToken,
  type StaffList,
  type StaffSummary,
  type StaffInvitation,
} from '@/lib/admin-foundation';

export default function StaffDirectory() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [list, setList] = useState<StaffList | null>(null);
  const [summary, setSummary] = useState<StaffSummary | null>(null);
  const [invitations, setInvitations] = useState<StaffInvitation[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    if (!getStaffToken()) {
      setList(null);
      setSummary(null);
      setInvitations([]);
      setError('Sign in to view staff accounts.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (search.trim()) q.set('search', search.trim());
      if (role) q.set('role', role);
      if (status) q.set('status', status);
      const [records, totals, pending] = await Promise.all([
        adminRequest<StaffList>(`admin/staff?${q}`),
        adminRequest<StaffSummary>('admin/staff/summary'),
        adminRequest<StaffInvitation[]>('admin/staff/invitations'),
      ]);
      if (current !== sequence.current) return;
      setList(records);
      setSummary(totals);
      setInvitations(pending);
    } catch (cause) {
      if (current !== sequence.current) return;
      setError(cause instanceof Error ? cause.message : 'Could not load staff.');
      setList(null);
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [page, search, role, status]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => {
      clearTimeout(timer);
      sequence.current += 1;
    };
  }, [load, revision]);
  async function revoke(invitation: StaffInvitation) {
    if (!window.confirm(`Revoke the invitation for ${invitation.email}?`)) return;
    try {
      setError('');
      await adminRequest(`admin/staff/invitations/${encodeURIComponent(invitation.id)}`, {
        method: 'DELETE',
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not revoke invitation.');
    }
  }
  return (
    <div className="space-y-5">
      <StaffSession onChange={() => setRevision((x) => x + 1)} />
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}{' '}
          <button onClick={() => void load()} className="underline">
            Retry
          </button>
        </p>
      )}
      <section
        className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 xl:grid-cols-4"
        aria-label="Staff summary"
      >
        {[
          ['Total roster', summary?.total],
          ['Active clearance', summary?.active],
          ['Pending invitations', summary?.pendingInvitations],
          ['Suspended access', summary?.suspended],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-navy">
              {value ?? '–'}
            </p>
          </div>
        ))}
      </section>
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <label className="relative min-w-0 basis-full sm:min-w-52 sm:flex-1 sm:basis-auto">
            <Search className="absolute left-3 top-3 text-slate-400" size={17} />
            <span className="sr-only">Search staff</span>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm outline-brand-blue"
            />
          </label>
          <BossSelect
            aria-label="Filter role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="sales_admin_staff">Sales/Admin Staff</option>
            <option value="content_admin">Content Admin</option>
          </BossSelect>
          <BossSelect
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </BossSelect>
          <Link
            href="/dev/admin/staff/invite"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-navy hover:bg-brand-blue px-4 text-sm font-bold text-white"
          >
            <UserPlus size={17} /> Invite staff
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="block w-full text-left text-sm xl:table">
            <thead
              className="hidden xl:table-header-group"
              data-style="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600"
            >
              <tr>
                <th className="px-5 py-4">Staff member</th>
                <th className="px-5 py-4">Work email</th>
                <th className="px-5 py-4">Assigned role</th>
                <th className="px-5 py-4">Account status</th>
                <th className="px-5 py-4">Last sign-in</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-slate-100 xl:table-row-group">
              {!loading &&
                list?.items.map((person) => (
                  <tr
                    key={person.id}
                    className="grid grid-cols-2 gap-3 p-4 hover:bg-slate-50 xl:table-row xl:p-0"
                  >
                    <td className="min-w-0 break-words xl:px-5 xl:py-4">
                      <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                        Staff member
                      </span>
                      <Link
                        href={`/dev/admin/staff/${person.id}`}
                        className="font-bold text-brand-navy hover:text-brand-blue hover:underline"
                      >
                        {person.fullName}
                      </Link>
                    </td>
                    <td className="min-w-0 break-words xl:px-5 xl:py-4 text-slate-600">
                      <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                        Work email
                      </span>
                      {person.email}
                    </td>
                    <td className="min-w-0 break-words xl:px-5 xl:py-4">
                      <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                        Assigned role
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-brand-navy">
                        {person.roles.map((x) => x.name).join(', ')}
                      </span>
                    </td>
                    <td className="min-w-0 break-words xl:px-5 xl:py-4">
                      <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                        Account status
                      </span>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${person.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
                      >
                        {person.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="min-w-0 break-words xl:px-5 xl:py-4 text-xs text-slate-500">
                      <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                        Last sign-in
                      </span>
                      {person.lastSignInAt
                        ? new Date(person.lastSignInAt).toLocaleString()
                        : 'Never'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {loading && <p className="p-5 text-sm text-slate-500">Loading staff…</p>}
          {!loading && !list?.items.length && (
            <p className="p-10 text-center text-sm text-slate-600">
              {error
                ? 'Staff records are unavailable. Retry loading to continue.'
                : 'No staff match these filters.'}
            </p>
          )}
        </div>
        <div className="flex justify-between gap-3 border-t border-slate-100 bg-white px-5 py-4 text-xs text-slate-600">
          <span>
            {list ? `Showing ${list.items.length} of ${list.total} accounts` : 'No records loaded'}
          </span>
          <div className="flex gap-3">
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
        </div>
      </section>
      {(search || role || status) && (
        <button
          type="button"
          onClick={() => {
            setSearch('');
            setRole('');
            setStatus('');
            setPage(1);
          }}
          className="min-h-10 text-xs font-semibold text-brand-blue"
        >
          Clear filters
        </button>
      )}
      {invitations.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-brand-navy">Pending invitations</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {invitations.map((x) => (
              <li
                key={x.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <span>
                  <strong>{x.fullName}</strong> · {x.email} · {x.role.name}
                  <span className="mt-1 block text-xs text-slate-500">
                    Expires {new Date(x.expiresAt).toLocaleString()}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void revoke(x)}
                  className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
