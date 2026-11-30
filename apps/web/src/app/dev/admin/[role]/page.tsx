import { notFound } from 'next/navigation';
import { BookOpen, ClipboardList, Inbox } from 'lucide-react';
import { AdminShell } from '@/components/layout/admin-shell';
import SuperAdminDashboard from '../page';
import SalesDashboard from './sales-dashboard';

export default async function RoleDashboard({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (role === 'super-admin') return <SuperAdminDashboard />;
  if (role === 'sales') return <SalesDashboard />;
  if (role !== 'content') notFound();
  return <AdminShell role="content"><div className="space-y-6">
    <div className="rounded-lg bg-[#e8ecff] px-4 py-3 text-xs text-brand-navy"><strong>Role preview</strong> — article endpoints are not implemented yet.</div>
    <div><p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">Editorial desk</p><h1 className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">Content Workspace</h1><p className="mt-3 text-sm text-slate-600">Manage articles and prepare content for publication.</p></div>
    <section aria-label="Overview metrics" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[{ label: 'Published articles', icon: BookOpen }, { label: 'Draft articles', icon: ClipboardList }].map(({ label, icon: Icon }) => <article key={label} className="min-h-40 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><Icon className="mb-6 text-brand-blue" size={21} aria-hidden="true" /><h2 className="text-sm text-slate-600">{label}</h2><p className="mt-1 text-2xl font-extrabold text-brand-navy">–</p></article>)}</section>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]"><section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-brand-navy">Recent articles</h2><p className="mt-1 text-sm text-slate-500">Draft and published articles will appear here.</p><div className="mt-6 flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-center"><Inbox className="text-brand-blue" /><p className="mt-3 font-semibold text-brand-navy">No records to display</p><p className="mt-1 px-4 text-sm text-slate-500">This panel will populate when the content API is available.</p></div></section><section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-brand-navy">Publishing workflow</h2><p className="mt-1 text-sm text-slate-500">Move articles from draft to publication.</p><div className="mt-6 space-y-3">{['Draft', 'Ready for review', 'Published'].map(item => <div key={item} className="flex items-center justify-between rounded-lg bg-[#f3f5ff] px-4 py-3 text-sm text-brand-navy"><span>{item}</span><span className="font-bold text-slate-400">–</span></div>)}</div></section></div>
  </div></AdminShell>;
}
