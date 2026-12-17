import Link from 'next/link';
import { StaffPage, StaffTabs } from '@/components/admin/staff-preview';
import { KeyRound, LockKeyhole, UserRoundCheck } from 'lucide-react';

export default function Page() {
  return (
    <StaffPage
      title="Manage Staff Access"
      description="Review how invitations, role changes, and suspension should work in the admin console."
    >
      <StaffTabs current="access" />
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          {
            icon: UserRoundCheck,
            title: 'Invitations',
            detail:
              'Super Admin creates a one-time invitation token for a work email and approved role.',
            action: 'Invite staff',
            href: '/dev/admin/staff/invite',
          },
          {
            icon: KeyRound,
            title: 'Role assignments',
            detail:
              'Only Super Admin can change an account’s role. Effective permissions come from the server.',
            action: 'Review roles',
            href: '/dev/admin/staff/roles',
          },
          {
            icon: LockKeyhole,
            title: 'Account suspension',
            detail:
              'Suspending an account invalidates active sessions and records who made the change.',
            action: 'Review staff',
            href: '/dev/admin/staff',
          },
        ].map(({ icon: Icon, title, detail, action, href }) => (
          <article key={title} className="rounded-lg border border-slate-200 bg-white p-6">
            <div className="inline-flex rounded-lg bg-[#e8ecff] p-3 text-brand-blue">
              <Icon size={22} />
            </div>
            <h2 className="mt-5 text-sm font-semibold text-brand-navy">{title}</h2>
            <p className="mt-2 min-h-20 text-sm leading-6 text-slate-600">{detail}</p>
            <Link
              href={href}
              className="mt-5 inline-block text-sm font-semibold text-brand-blue hover:underline"
            >
              {action} →
            </Link>
          </article>
        ))}
      </div>
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-brand-navy">Access policy</h2>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-4">
            <dt className="text-sm font-bold text-brand-navy">Super Admin</dt>
            <dd className="mt-1 text-sm text-slate-600">
              Staff, roles, settings, inventory, and sales operations.
            </dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-4">
            <dt className="text-sm font-bold text-brand-navy">Sales/Admin Staff</dt>
            <dd className="mt-1 text-sm text-slate-600">
              Vehicles, leads, sell requests, and import requests.
            </dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-4">
            <dt className="text-sm font-bold text-brand-navy">Content Admin</dt>
            <dd className="mt-1 text-sm text-slate-600">
              Blog content, with no access to customer or sales records.
            </dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-4">
            <dt className="text-sm font-bold text-brand-navy">Server enforcement</dt>
            <dd className="mt-1 text-sm text-slate-600">
              Every protected request must check the current session and effective permissions.
            </dd>
          </div>
        </dl>
      </section>
    </StaffPage>
  );
}
