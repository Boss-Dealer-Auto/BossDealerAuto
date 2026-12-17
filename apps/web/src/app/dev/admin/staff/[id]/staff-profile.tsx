'use client';

import { BossSelect } from '@/components/shared/boss-select';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StaffPage } from '@/components/admin/staff-preview';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest, getStaffToken, type StaffAccount } from '@/lib/admin-foundation';

export default function StaffProfile({ id }: { id: string }) {
  const [person, setPerson] = useState<StaffAccount | null>(null);
  const [name, setName] = useState('');
  const [roleCode, setRoleCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!getStaffToken()) return;
    adminRequest<StaffAccount>('auth/me')
      .then((account) => setIsSuperAdmin(account.roles.some((role) => role.code === 'super_admin')))
      .catch(() => setIsSuperAdmin(false));
  }, []);
  const load = useCallback(async () => {
    if (!getStaffToken()) {
      setPerson(null);
      return;
    }
    try {
      setError('');
      const staff = await adminRequest<StaffAccount>(`admin/staff/${encodeURIComponent(id)}`);
      setPerson(staff);
      setName(staff.fullName);
      setRoleCode(staff.roles[0]?.code ?? '');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load profile.');
    }
  }, [id]);
  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load, revision]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) return;
    const changes = {
      ...(name.trim() !== person.fullName ? { fullName: name.trim() } : {}),
      ...(roleCode !== person.roles[0]?.code ? { roleCode } : {}),
    };
    if (!Object.keys(changes).length) {
      setMessage('No changes to save.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminRequest(`admin/staff/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      });
      setMessage('Staff profile updated. Existing sessions were revoked if the role changed.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update staff.');
    } finally {
      setBusy(false);
    }
  }
  async function changeAccess() {
    if (
      !person ||
      !window.confirm(`${person.isActive ? 'Suspend' : 'Restore'} access for ${person.fullName}?`)
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminRequest(`admin/staff/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !person.isActive }),
      });
      setMessage(person.isActive ? 'Access suspended and sessions revoked.' : 'Access restored.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update access.');
    } finally {
      setBusy(false);
    }
  }
  async function resetMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !person ||
      !window.confirm(`Reset MFA for ${person.fullName}? Their sessions will be revoked.`)
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminRequest(`admin/staff/${encodeURIComponent(id)}/mfa-reset`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setReason('');
      setMessage('MFA reset. The staff member must enroll an authenticator at the next sign-in.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reset MFA.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <StaffPage
      title="Staff Profile"
      description="Review the staff account and manage its access."
      back
    >
      <StaffSession onChange={() => setRevision((x) => x + 1)} />
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700">
          {message}
        </p>
      )}
      {!person ? (
        <p className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-600">
          Connect a staff session to load this profile.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
          <form onSubmit={save} className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-brand-navy">{person.fullName}</h2>
            <p className="mt-1 text-sm text-slate-500">{person.email}</p>
            <dl className="my-6 grid gap-4 border-y border-slate-100 py-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase text-slate-500">Account status</dt>
                <dd className="mt-1 font-semibold">{person.isActive ? 'Active' : 'Suspended'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-slate-500">Last sign-in</dt>
                <dd className="mt-1 font-semibold">
                  {person.lastSignInAt ? new Date(person.lastSignInAt).toLocaleString() : 'Never'}
                </dd>
              </div>
            </dl>
            <div className="grid gap-4">
              <label className="text-sm font-semibold text-brand-navy">
                Full name
                <input
                  required
                  maxLength={180}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal"
                />
              </label>
              <label className="text-sm font-semibold text-brand-navy">
                Assigned role
                <BossSelect
                  value={roleCode}
                  onChange={(e) => setRoleCode(e.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 font-normal"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="sales_admin_staff">Sales/Admin Staff</option>
                  <option value="content_admin">Content Admin</option>
                </BossSelect>
              </label>
            </div>
            <button
              disabled={busy || !name.trim()}
              className="mt-6 rounded-lg bg-brand-navy hover:bg-brand-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              Save changes
            </button>
          </form>
          <aside className="h-fit rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Manage access</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Suspension ends active sessions. The server protects your own account and the final
              active Super Admin.
            </p>
            <button
              disabled={busy}
              onClick={() => void changeAccess()}
              className="mt-6 w-full rounded-lg border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50"
            >
              {person.isActive ? 'Suspend access' : 'Restore access'}
            </button>
            {isSuperAdmin && (
              <form onSubmit={resetMfa} className="mt-6 border-t pt-5">
                <h3 className="text-sm font-bold text-brand-navy">Reset authenticator</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Requires a fresh Super Admin MFA sign-in. The staff member will enroll again.
                </p>
                <label className="mt-3 block text-sm">
                  Reason
                  <textarea
                    required
                    maxLength={1000}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="mt-1 w-full rounded-lg border p-2"
                    rows={3}
                  />
                </label>
                <button
                  disabled={busy || !reason.trim()}
                  className="mt-3 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                >
                  Reset MFA
                </button>
              </form>
            )}
          </aside>
        </div>
      )}
    </StaffPage>
  );
}
