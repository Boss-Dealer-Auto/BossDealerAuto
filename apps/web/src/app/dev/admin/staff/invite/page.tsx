'use client';

import { BossSelect } from '@/components/shared/boss-select';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { StaffPage } from '@/components/admin/staff-preview';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest } from '@/lib/admin-foundation';

type InviteResult = { email: string; delivered: boolean; expiresAt: string };
export default function Page() {
  const [fullName, setFullName] = useState(''),
    [email, setEmail] = useState(''),
    [roleCode, setRoleCode] = useState('sales_admin_staff'),
    [result, setResult] = useState<InviteResult | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const sent = await adminRequest<InviteResult>('admin/staff/invitations', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, roleCode }),
      });
      if (!sent.delivered) throw new Error('The invitation was not confirmed as delivered.');
      setResult(sent);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send invitation.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <StaffPage
      title="Invite Staff Member"
      description="Email a time-limited invitation for an approved operational role."
      back
    >
      <StaffSession onChange={() => setError('')} />
      {result ? (
        <section className="max-w-3xl rounded-lg border border-emerald-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-brand-navy">Invitation sent</h2>
          <p className="mt-1 text-sm text-slate-500">
            An invitation link was sent to {result.email}. It expires{' '}
            {new Date(result.expiresAt).toLocaleString()}.
          </p>
          <Link
            href="/dev/admin/staff"
            className="mt-5 inline-block text-sm font-bold text-brand-blue"
          >
            Back to staff directory
          </Link>
        </section>
      ) : (
        <form
          onSubmit={submit}
          className="max-w-3xl rounded-lg border border-slate-200 bg-white p-5 sm:p-8"
        >
          <h2 className="border-b border-slate-100 pb-5 text-sm font-semibold text-brand-navy">
            Staff information
          </h2>
          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="mt-6 grid gap-5">
            <label className="text-sm font-semibold text-brand-navy">
              Full name
              <input
                required
                maxLength={180}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal"
              />
            </label>
            <label className="text-sm font-semibold text-brand-navy">
              Work email
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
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
                <option value="sales_admin_staff">Sales/Admin Staff</option>
                <option value="content_admin">Content Admin</option>
              </BossSelect>
            </label>
          </div>
          <div className="mt-7 flex justify-end gap-3 border-t border-slate-100 pt-5">
            <Link
              href="/dev/admin/staff"
              className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-brand-navy"
            >
              Cancel
            </Link>
            <button
              disabled={busy}
              className="rounded-lg bg-brand-navy hover:bg-brand-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Send invitation'}
            </button>
          </div>
        </form>
      )}
    </StaffPage>
  );
}
