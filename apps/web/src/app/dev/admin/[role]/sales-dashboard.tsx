"use client";
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CarFront, ClipboardList, FileInput, Inbox, Users } from 'lucide-react';
import { AdminShell } from '@/components/layout/admin-shell';
import { StaffSession } from '@/components/admin/staff-session';
import { getStaffToken, inventoryRequest, type VehicleSummary } from '@/lib/inventory';
import { leadsRequest, type LeadList, type LeadSummary } from '@/lib/leads';

export default function SalesDashboard() {
  const [vehicles, setVehicles] = useState<VehicleSummary | null>(null);
  const [leads, setLeads] = useState<LeadSummary | null>(null);
  const [recent, setRecent] = useState<LeadList | null>(null);
  const [revision, setRevision] = useState(0); const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!getStaffToken()) { setVehicles(null); setLeads(null); setRecent(null); return; }
    const [inventory, pipeline, latest] = await Promise.allSettled([
      inventoryRequest<VehicleSummary>('/summary'), leadsRequest<LeadSummary>('/summary'), leadsRequest<LeadList>('?pageSize=5'),
    ]);
    setVehicles(inventory.status === 'fulfilled' ? inventory.value : null);
    setLeads(pipeline.status === 'fulfilled' ? pipeline.value : null);
    setRecent(latest.status === 'fulfilled' ? latest.value : null);
    setError([inventory, pipeline, latest].filter(result => result.status === 'rejected').map(result => result.status === 'rejected' ? String(result.reason instanceof Error ? result.reason.message : result.reason) : '').join(' / '));
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load, revision]);
  const cards = [
    { label: 'Available vehicles', value: vehicles?.counts.AVAILABLE, icon: CarFront, href: '/dev/admin/vehicles' },
    { label: 'New buyer leads', value: leads?.counts.NEW, icon: Users, href: '/dev/admin/leads?role=sales' },
    { label: 'Open sell requests', value: null, icon: ClipboardList },
    { label: 'Active import requests', value: null, icon: FileInput, href: '/dev/admin/import-requests' },
  ];
  return <AdminShell role="sales"><div className="space-y-6"><StaffSession onChange={() => setRevision(value => value + 1)} />
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error} <button onClick={() => void load()} className="underline">Retry</button></p>}
    <div className="rounded-lg bg-[#e8ecff] px-4 py-3 text-xs text-brand-navy"><strong>Partial live data</strong> — vehicles and buyer leads use the API; sell and import requests await endpoints.</div>
    <div><p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">Operations desk</p><h1 className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">Sales & Operations Overview</h1><p className="mt-3 text-sm text-slate-600">Review inventory and the customer requests that need follow-up.</p></div>
    <section aria-label="Overview metrics" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{cards.map(({ label, value, icon: Icon, href }) => <article key={label} className="min-h-40 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><Icon className="mb-6 text-brand-blue" size={21} aria-hidden="true" /><h2 className="text-sm text-slate-600">{label}</h2><p className="mt-1 text-2xl font-extrabold text-brand-navy">{value ?? '–'}</p>{href && <Link href={href} className="mt-2 inline-block text-xs font-semibold text-brand-blue">View records</Link>}</article>)}</section>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]"><section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-brand-navy">Requests needing attention</h2><p className="mt-1 text-sm text-slate-500">Latest buyer enquiries</p>{recent?.items.length ? <ul className="mt-5 divide-y divide-slate-100">{recent.items.map(lead => <li key={lead.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><Link href={`/dev/admin/leads/${lead.id}?role=sales`} className="font-semibold text-brand-blue">{lead.fullName}</Link><p className="text-xs text-slate-500">{lead.vehicle ? `${lead.vehicle.year} ${lead.vehicle.make} ${lead.vehicle.model}` : 'Vehicle unavailable'}</p></div><span className="rounded-full bg-[#e8ecff] px-2 py-1 text-xs font-semibold text-brand-blue">{lead.status}</span></li>)}</ul> : <div className="mt-6 flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-center"><Inbox className="text-brand-blue" /><p className="mt-3 font-semibold text-brand-navy">No records to display</p><p className="mt-1 px-4 text-sm text-slate-500">Buyer enquiries will appear here.</p></div>}</section>
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-brand-navy">Work queue</h2><p className="mt-1 text-sm text-slate-500">Prioritize follow-up across the operational modules.</p><div className="mt-6 space-y-3">{[['New leads', leads?.counts.NEW], ['Contacted', leads?.counts.CONTACTED], ['Negotiating', leads?.counts.NEGOTIATING], ['Sell requests', null], ['Import requests', null]].map(([label, count]) => <div key={String(label)} className="flex items-center justify-between rounded-lg bg-[#f3f5ff] px-4 py-3 text-sm text-brand-navy"><span>{label}</span><span className="font-bold">{count ?? '–'}</span></div>)}</div></section></div>
  </div></AdminShell>;
}
