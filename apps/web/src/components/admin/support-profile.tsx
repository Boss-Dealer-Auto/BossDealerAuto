'use client';
import Link from 'next/link';
import { SupportShell } from './support-shell';
import { SupportBadge, SupportFeedback } from './support-controls';
import { useSupportData, label, type CustomerProfile } from '@/lib/support';

export function SupportProfile({ customerId }: { customerId: string }) {
  if (!customerId)
    return (
      <SupportShell
        current="customers"
        title="Customer profile"
        description="Choose a customer from the directory."
      >
        <Link href="/dev/admin/support" className="font-semibold text-brand-blue">
          Open customer directory
        </Link>
      </SupportShell>
    );
  return <Profile customerId={customerId} />;
}
function Profile({ customerId }: { customerId: string }) {
  const state = useSupportData<CustomerProfile>(`customers/${encodeURIComponent(customerId)}`);
  const data = state.data;
  const activity = data
    ? [
        ...data.leads.map((item) => ({
          id: `lead-${item.id}`,
          title: `Buyer enquiry: ${item.vehicle ? `${item.vehicle.year} ${item.vehicle.make} ${item.vehicle.model}` : 'Vehicle unavailable'}`,
          status: item.status,
          date: item.createdAt,
          href: `/dev/admin/leads/${item.id}?role=${state.role}`,
        })),
        ...data.selling.map((item) => ({
          id: `sell-${item.id}`,
          title: `Sell request ${item.reference}: ${item.year} ${item.make} ${item.model}`,
          status: item.status,
          date: item.createdAt,
          href: `/dev/admin/sell-requests/detail?id=${item.id}`,
        })),
        ...data.imports.map((item) => ({
          id: `import-${item.id}`,
          title: `Import ${item.reference}: ${item.preferredMake} ${item.preferredModel ?? ''}`,
          status: item.status,
          date: item.createdAt,
          href: `/dev/admin/import-requests/detail?id=${item.id}`,
        })),
        ...data.cases.map((item) => ({
          id: `case-${item.id}`,
          title: `Support: ${item.subject}`,
          status: item.status,
          date: item.updatedAt,
          href: '/dev/admin/support/cases',
        })),
      ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    : [];
  return (
    <SupportShell
      current="customers"
      title={data?.customer.fullName || 'Customer profile'}
      description="Contact details and activity linked to this customer account."
    >
      <SupportFeedback {...state} />
      <Link href="/dev/admin/support" className="text-sm font-semibold text-brand-blue">
        Back to customer directory
      </Link>
      {data && (
        <>
          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-brand-navy">Profile &amp; contact</h2>
              <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                {[
                  ['Full name', data.customer.fullName || 'Not provided'],
                  ['Email', data.customer.email],
                  ['Phone', data.customer.phone || 'Not provided'],
                  ['Account created', new Date(data.customer.createdAt).toLocaleDateString()],
                ].map(([name, value]) => (
                  <div key={name}>
                    <dt className="text-xs text-slate-500">{name}</dt>
                    <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-brand-navy">Contact customer</h2>
              <p className="mt-2 text-sm text-slate-500">
                Use the contact details provided by the customer.
              </p>
              <div className="mt-5 flex flex-wrap gap-4">
                <a
                  href={`mailto:${data.customer.email}`}
                  className="text-sm font-semibold text-brand-blue"
                >
                  Email customer
                </a>
                {data.customer.phone && (
                  <a
                    href={`tel:${data.customer.phone}`}
                    className="text-sm font-semibold text-brand-blue"
                  >
                    Call customer
                  </a>
                )}
              </div>
            </section>
          </div>
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Linked activity</h2>
            <p className="mt-1 text-xs text-slate-500">
              Latest 20 records per category. Requests are matched by customer account ID.
            </p>
            <ul className="mt-4 divide-y divide-slate-100">
              {activity.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                >
                  <div>
                    <Link href={item.href} className="font-semibold text-brand-blue">
                      {item.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(item.date).toLocaleString()}
                    </p>
                  </div>
                  <SupportBadge status={item.status} />
                </li>
              ))}
            </ul>
            {!activity.length && (
              <p className="mt-5 text-sm text-slate-500">No linked requests or cases yet.</p>
            )}
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Follow-ups</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {data.followUps.map((item) => (
                <li key={item.id} className="py-3 text-sm">
                  <strong>{item.title}</strong>
                  <p className="mt-1 text-slate-500">
                    {new Date(item.dueAt).toLocaleString()} &middot; {label(item.status)} &middot;{' '}
                    {item.owner?.fullName ?? 'Unassigned'}
                  </p>
                </li>
              ))}
            </ul>
            {!data.followUps.length && (
              <p className="mt-4 text-sm text-slate-500">No follow-ups scheduled.</p>
            )}
            <Link
              href="/dev/admin/support/follow-ups"
              className="mt-4 inline-block text-sm font-semibold text-brand-blue"
            >
              Manage follow-ups
            </Link>
          </section>
        </>
      )}
    </SupportShell>
  );
}
