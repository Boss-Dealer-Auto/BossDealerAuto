"use client";
import Link from 'next/link';
import { ArrowRight, RefreshCw, Plus, Activity, CarFront, ClipboardList, FileInput, ShieldCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AdminShell } from '@/components/layout/admin-shell';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest, getStaffToken } from '@/lib/admin-foundation';
import type { SuperDashboardData } from '@/lib/dashboard';

const metrics = [
  { key: 'availableVehicles', label: 'Available vehicles', icon: CarFront, tag: 'Inventory', href: '/dev/admin/vehicles' },
  { key: 'newBuyerLeads', label: 'New customer leads', icon: Users, tag: 'Buyer enquiries', href: '/dev/admin/leads?role=super-admin' },
  { key: 'sellRequestsReceived', label: 'Sell requests received', icon: ClipboardList, tag: 'Seller intake', href: '/dev/admin/sell-requests' },
  { key: 'activeImportRequests', label: 'Active import requests', icon: FileInput, tag: 'Import desk', href: '/dev/admin/import-requests' },
  { key: 'requestsNeedingReview', label: 'Requests needing review', icon: Activity, tag: 'Action needed', href: '#review-queue' },
  { key: 'openBuyerEnquiries', label: 'Open buyer enquiries', icon: Users, tag: 'Follow-up', href: '/dev/admin/leads?role=super-admin' },
] as const;
const stages = [{ key: 'new', label: 'New enquiries' }, { key: 'underReview', label: 'Under review' }, { key: 'inProgress', label: 'In progress' }, { key: 'completed', label: 'Completed' }, { key: 'closed', label: 'Lost or rejected' }] as const;

function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"><div className="mb-5"><h2 className="text-sm font-semibold text-brand-navy">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>{children}</section>;
}

function ActivityTrend({ activity }: { activity: SuperDashboardData['activity'] }) {
  const max = Math.max(1, ...activity.daily.map(day => day.leads + day.sellRequests + day.importRequests));
  return <div>
    <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-600">{[['Buyer enquiries', '#2446ff'], ['Sell requests', '#a5b4fc'], ['Import requests', '#16a085']].map(([label, color]) => <span key={label} className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} />{label}</span>)}</div>
    <svg viewBox="0 0 600 210" className="w-full" role="img" aria-label="Daily buyer enquiries, sell requests and import submissions over the last 30 UTC days">
      {[...new Set([0, Math.ceil(max / 2), max])].map(tick => <g key={tick}><line x1="32" x2="596" y1={180 - tick / max * 160} y2={180 - tick / max * 160} stroke="#e2e8f0" /><text x="27" y={184 - tick / max * 160} textAnchor="end" fontSize="10" fill="#64748b">{tick}</text></g>)}
      {activity.daily.map((day, index) => {
        const scale = 160 / max;
        return <g key={day.date}><title>{`${day.date}: ${day.leads} buyer enquiries, ${day.sellRequests} sell requests, ${day.importRequests} imports`}</title>
          <rect x={35 + index * 18.5} y={180 - day.leads * scale} width="13" height={day.leads * scale} fill="#2446ff" />
          <rect x={35 + index * 18.5} y={180 - (day.leads + day.sellRequests) * scale} width="13" height={day.sellRequests * scale} fill="#a5b4fc" />
          <rect x={35 + index * 18.5} y={180 - (day.leads + day.sellRequests + day.importRequests) * scale} width="13" height={day.importRequests * scale} fill="#16a085" />
        </g>;
      })}
      <text x="32" y="203" fontSize="11" fill="#64748b">{activity.from}</text><text x="596" y="203" textAnchor="end" fontSize="11" fill="#64748b">{activity.to}</text>
    </svg>
    {!activity.daily.some(day => day.leads + day.sellRequests + day.importRequests > 0) && <p className="text-center text-sm text-slate-500">No new enquiries or requests in this period.</p>}
    <details className="mt-3 text-xs text-slate-600"><summary className="cursor-pointer font-semibold text-brand-blue">View daily counts</summary><div className="mt-3 max-h-56 overflow-auto"><table className="w-full text-left"><thead><tr><th className="py-2">Date (UTC)</th><th>Enquiries</th><th>Sell requests</th><th>Imports</th></tr></thead><tbody>{activity.daily.map(day => <tr key={day.date} className="border-t border-slate-100"><td className="py-2">{day.date}</td><td>{day.leads}</td><td>{day.sellRequests}</td><td>{day.importRequests}</td></tr>)}</tbody></table></div></details>
  </div>;
}

export default function SuperAdminDashboard() {
  const [data, setData] = useState<SuperDashboardData | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [revision, setRevision] = useState(0);
  const load = useCallback(async () => {
    setError('');
    if (!getStaffToken()) { setData(null); setLoading(false); return; }
    setLoading(true);
    try { setData(await adminRequest<SuperDashboardData>('admin/dashboard/super-admin')); }
    catch (cause) { setData(null); setError(cause instanceof Error ? cause.message : 'Could not load the business dashboard.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load, revision]);
  const placeholder = loading ? '...' : '-';
  const attention = [
    { label: 'New buyer enquiries', count: data?.attention.newBuyerLeads, href: '/dev/admin/leads?role=super-admin' },
    { label: 'Seller requests to review', count: data?.attention.sellerRequestsToReview, href: '/dev/admin/sell-requests' },
    { label: 'Import requests to review', count: data?.attention.importRequestsToReview, href: '/dev/admin/import-requests' },
  ];
  return <AdminShell role="super-admin"><div className="space-y-6">
    <StaffSession onChange={() => setRevision(value => value + 1)} />
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error} <button onClick={() => void load()} className="underline">Retry</button></p>}
    {loading && <p role="status" className="text-sm text-slate-500">Loading business dashboard...</p>}
    {!loading && !data && !error && <p className="text-sm text-slate-500">Sign in to view your business dashboard.</p>}
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight text-brand-navy">Dealership overview</h1><p className="mt-1 text-sm text-slate-500">Inventory, incoming requests and the work awaiting your team.</p></div><div className="flex items-center gap-2"><button type="button" disabled={loading} onClick={() => void load()} aria-label="Refresh dashboard" className="rounded-md border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button><Link href="/dev/admin/vehicles/new" className="inline-flex items-center gap-2 rounded-md bg-brand-navy px-3 py-2.5 text-xs font-semibold text-white hover:bg-brand-blue"><Plus size={15} />Add vehicle</Link></div></div>
    <section aria-label="Key metrics" className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-200 gap-px xl:grid-cols-3">{metrics.map(({ key, label, icon: Icon, tag, href }) => <Link key={key} href={href} className="group bg-white p-4 transition-colors hover:bg-slate-50 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-blue sm:p-5"><div className="flex items-center justify-between gap-2"><h2 className="text-xs font-medium text-slate-500">{label}</h2><Icon size={15} className="text-slate-400" aria-hidden="true" /></div><div className="mt-3 flex items-end justify-between"><p className="text-3xl font-semibold tracking-tight tabular-nums text-brand-navy">{data?.summary[key]?.toLocaleString() ?? placeholder}</p><span className="flex items-center gap-1 text-[11px] text-slate-400">{tag}<ArrowRight size={12} className="group-hover:text-brand-blue" /></span></div></Link>)}</section>
    <section id="review-queue" aria-labelledby="review-heading" className="overflow-hidden rounded-lg border border-slate-200 bg-white"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4"><h2 id="review-heading" className="text-sm font-semibold text-brand-navy">Awaiting first review</h2><span className="text-xs text-slate-500">Open a queue to review its records</span></div><div className="grid divide-y divide-slate-100 md:grid-cols-3 md:divide-x md:divide-y-0">{attention.map(item => <Link key={item.label} href={item.href} className="group flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue"><span className="text-sm text-slate-600">{item.label}</span><span className="flex items-center gap-3"><strong className={`text-lg font-semibold tabular-nums ${item.count ? 'text-amber-700' : 'text-slate-400'}`}>{item.count ?? placeholder}</strong><ArrowRight size={15} className="text-slate-400 group-hover:text-brand-blue" /></span></Link>)}</div>{data && attention.every(item => item.count === 0) && <p className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs text-emerald-700"><ShieldCheck size={16} />All incoming queues have been reviewed.</p>}</section>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(290px,1fr)]">
      <Panel title="Business activity trend" description="New buyer enquiries, sell requests and import submissions over the last 30 UTC days">{data ? <ActivityTrend activity={data.activity} /> : <p className="flex min-h-56 items-center justify-center text-sm text-slate-500">{loading ? 'Loading activity...' : 'Activity data is unavailable.'}</p>}</Panel>
      <Panel title="Operational pipeline" description="Buyer enquiries, seller requests and imports grouped by current stage"><div className="space-y-3">{stages.map(({ key, label }) => <div key={key} className="flex items-center justify-between border-b border-slate-100 px-1 py-3 text-sm last:border-0"><span>{label}</span><span className="font-semibold tabular-nums">{data?.pipeline[key] ?? placeholder}</span></div>)}</div></Panel>
    </div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(290px,1fr)]">
      <Panel title="Workspace shortcuts" description="Open the tools used to keep the dealership moving."><div className="grid gap-2 sm:grid-cols-2">{[{ label: 'Vehicle inventory', href: '/dev/admin/vehicles' }, { label: 'Customer directory', href: '/dev/admin/support' }, { label: 'Reports & analytics', href: '/dev/admin/reports' }, { label: 'Staff audit trail', href: '/dev/admin/staff/audit' }].map(item => <Link key={item.href} href={item.href} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-3 text-sm text-slate-600 hover:border-slate-300 hover:bg-slate-50">{item.label}<ArrowRight size={14} /></Link>)}</div></Panel>
      <Panel title="Team overview" description="Current staff access and outstanding invitations"><div className="space-y-3">{[['Active staff', data?.team.activeStaff], ['Total staff', data?.team.totalStaff], ['Pending invitations', data?.team.pendingInvitations]].map(([label, count]) => <div key={String(label)} className="flex items-center justify-between text-sm"><span>{label}</span><strong>{count ?? placeholder}</strong></div>)}</div><Link href="/dev/admin/staff" className="mt-5 inline-block text-sm font-semibold text-brand-blue">Manage staff</Link></Panel>
    </div>
    {data && <p className="text-xs text-slate-400">Updated <time dateTime={data.generatedAt}>{new Date(data.generatedAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' })}</time> (Lagos). Totals show current all-time records.</p>}
    <p className="border-t border-slate-200 pt-5 text-xs text-slate-500">Available vehicles include unpublished inventory. Pipeline counts show current statuses; the activity chart counts new submissions.</p>
  </div></AdminShell>;
}
