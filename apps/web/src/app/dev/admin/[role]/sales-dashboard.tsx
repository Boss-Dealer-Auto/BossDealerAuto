'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CarFront, ClipboardList, FileInput, Inbox, Users } from 'lucide-react';
import { LeadStatusBadge } from '@/components/admin/lead-status-badge';
import { AdminShell } from '@/components/layout/admin-shell';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest, getStaffToken } from '@/lib/admin-foundation';
import type { LeadStatus } from '@/lib/leads';

type StaffDashboard = {
  generatedAt: string;
  summary: {
    availableVehicles: number;
    newBuyerLeads: number;
    openSellRequests: number;
    activeImportRequests: number;
  };
  workQueue: {
    newLeads: number;
    contactedLeads: number;
    negotiatingLeads: number;
    openSellRequests: number;
    activeImportRequests: number;
  };
  recentLeads: {
    id: string;
    fullName: string;
    status: LeadStatus;
    createdAt: string;
    vehicle: { id: string; year: number; make: string; model: string } | null;
  }[];
};

export default function SalesDashboard() {
  const [dashboard, setDashboard] = useState<StaffDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    if (!getStaffToken()) {
      setDashboard(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setDashboard(await adminRequest<StaffDashboard>('admin/dashboard/staff'));
    } catch (cause) {
      setDashboard(null);
      setError(cause instanceof Error ? cause.message : 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, revision]);
  const cards = [
    {
      label: 'Available vehicles',
      value: dashboard?.summary.availableVehicles,
      icon: CarFront,
      href: '/dev/admin/vehicles',
    },
    {
      label: 'New buyer leads',
      value: dashboard?.summary.newBuyerLeads,
      icon: Users,
      href: '/dev/admin/leads?role=sales',
    },
    {
      label: 'Open sell requests',
      value: dashboard?.summary.openSellRequests,
      icon: ClipboardList,
      href: '/dev/admin/sell-requests',
    },
    {
      label: 'Active import requests',
      value: dashboard?.summary.activeImportRequests,
      icon: FileInput,
      href: '/dev/admin/import-requests',
    },
  ];
  return (
    <AdminShell role="sales">
      <div className="space-y-5">
        <StaffSession onChange={() => setRevision((value) => value + 1)} />
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}{' '}
            <button onClick={() => void load()} className="underline">
              Retry
            </button>
          </p>
        )}
        {loading && (
          <p role="status" className="text-sm text-slate-500">
            Loading dashboard...
          </p>
        )}
        {!loading && !dashboard && !error && (
          <p className="text-sm text-slate-500">Sign in to view your operations dashboard.</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
              Sales & operations
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              Review inventory and the customer requests that need follow-up.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="min-h-10 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <Link
              href="/dev/admin/vehicles"
              className="inline-flex min-h-10 items-center rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue"
            >
              View inventory
            </Link>
          </div>
        </div>
        <section
          aria-label="Overview metrics"
          className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
        >
          {cards.map(({ label, value, icon: Icon, href }) => (
            <article key={label} className="rounded-lg border border-slate-200 bg-white p-5">
              <Icon className="mb-3 text-slate-400" size={21} aria-hidden="true" />
              <h2 className="text-sm text-slate-600">{label}</h2>
              <p className="mt-1 text-2xl font-semibold text-brand-navy">
                {value ?? (loading ? '...' : '-')}
              </p>
              {href && (
                <Link
                  href={href}
                  className="mt-2 inline-block text-xs font-semibold text-brand-blue"
                >
                  View records
                </Link>
              )}
            </article>
          ))}
        </section>
        <Link
          href="/dev/admin/support/follow-ups"
          className="inline-flex min-h-10 items-center text-xs font-medium text-brand-blue hover:underline"
        >
          Open scheduled customer follow-ups
        </Link>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Requests needing attention</h2>
            <p className="mt-1 text-sm text-slate-500">Latest open buyer enquiries</p>
            {dashboard?.recentLeads.length ? (
              <ul className="mt-5 divide-y divide-slate-100">
                {dashboard.recentLeads.map((lead) => (
                  <li
                    key={lead.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <Link
                        href={`/dev/admin/leads/${lead.id}?role=sales`}
                        className="font-semibold text-brand-blue"
                      >
                        {lead.fullName}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {lead.vehicle
                          ? `${lead.vehicle.year} ${lead.vehicle.make} ${lead.vehicle.model}`
                          : 'Vehicle unavailable'}
                      </p>
                    </div>
                    <LeadStatusBadge status={lead.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-6 flex min-h-48 flex-col items-center justify-center rounded-lg border border-slate-100 text-center">
                <Inbox className="text-brand-blue" />
                <p className="mt-3 font-semibold text-brand-navy">
                  {loading
                    ? 'Loading enquiries...'
                    : error
                      ? 'Could not load enquiries'
                      : 'No open enquiries'}
                </p>
                <p className="mt-1 px-4 text-sm text-slate-500">
                  New, contacted and negotiating buyer enquiries appear here.
                </p>
              </div>
            )}
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Work queue</h2>
            <p className="mt-1 text-sm text-slate-500">
              Prioritize follow-up across the operational modules.
            </p>
            <div className="mt-4 divide-y divide-slate-100">
              {[
                ['New leads', dashboard?.workQueue.newLeads],
                ['Contacted', dashboard?.workQueue.contactedLeads],
                ['Negotiating', dashboard?.workQueue.negotiatingLeads],
                ['Sell requests', dashboard?.workQueue.openSellRequests],
                ['Import requests', dashboard?.workQueue.activeImportRequests],
              ].map(([label, count]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between px-1 py-3 text-sm text-brand-navy"
                >
                  <Link
                    href={
                      label === 'Sell requests'
                        ? '/dev/admin/sell-requests'
                        : label === 'Import requests'
                          ? '/dev/admin/import-requests'
                          : '/dev/admin/leads?role=sales'
                    }
                    className="text-brand-blue hover:underline"
                  >
                    {label}
                  </Link>
                  <span className="font-semibold">{count ?? (loading ? '...' : '-')}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
        <p className="border-t border-slate-200 pt-4 text-xs text-slate-400">
          Figures reflect the current team workspace. Open a record to review its details.
        </p>
      </div>
    </AdminShell>
  );
}
