"use client";
import { Activity, AlertTriangle, CarFront, ClipboardList, FileInput, ShieldCheck, Users } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { StaffSession } from "@/components/admin/staff-session";
import { getStaffToken, inventoryRequest, type VehicleList } from "@/lib/inventory";
import { leadsRequest, type LeadSummary } from "@/lib/leads";

const metrics = [
  { label: "Available vehicles", icon: CarFront, tag: "Inventory" },
  { label: "New customer leads", icon: Users, tag: "Buyer enquiries" },
  { label: "Sell requests received", icon: ClipboardList, tag: "Seller intake" },
  { label: "Active import requests", icon: FileInput, tag: "Import desk" },
  { label: "Requests needing review", icon: Activity, tag: "Action needed" },
  { label: "Overdue follow-ups", icon: AlertTriangle, tag: "Attention" },
];

function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5"><h2 className="text-lg font-bold text-brand-navy">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>{children}</section>;
}

export default function AdminDesignPreview() {
  const [inventory, setInventory] = useState<number | null>(null);
  const [leads, setLeads] = useState<LeadSummary | null>(null);
  const [error, setError] = useState(""); const [revision, setRevision] = useState(0);
  const load = useCallback(async () => {
    if (!getStaffToken()) { setInventory(null); setLeads(null); return; }
    const [vehiclesResult, leadsResult] = await Promise.allSettled([inventoryRequest<VehicleList>("?pageSize=1&status=AVAILABLE").then(result => result.total), leadsRequest<LeadSummary>("/summary")]);
    setInventory(vehiclesResult.status === "fulfilled" ? vehiclesResult.value : null);
    setLeads(leadsResult.status === "fulfilled" ? leadsResult.value : null);
    setError([vehiclesResult, leadsResult].filter(result => result.status === "rejected").map(result => result.status === "rejected" ? String(result.reason instanceof Error ? result.reason.message : result.reason) : "").join(" / "));
  }, []);
  useEffect(() => { queueMicrotask(() => { void load(); }); }, [load, revision]);
  const values: Record<string, number | null> = { "Available vehicles": inventory, "New customer leads": leads?.counts.NEW ?? null, "Sell requests received": null, "Active import requests": null, "Requests needing review": null, "Overdue follow-ups": null };
  return <AdminShell role="super-admin">
    <div className="space-y-6">
      <StaffSession onChange={() => setRevision(x => x + 1)} />
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error} <button onClick={() => void load()} className="underline">Retry</button></p>}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#e8ecff] px-4 py-3 text-xs text-brand-navy"><span><strong className="mr-2">ⓘ Design preview</strong>Inventory and lead counts use API summaries. Other modules await endpoints.</span><span className="rounded-full bg-white px-2 py-1 font-semibold text-brand-blue">PARTIAL LIVE DATA</span></div>
      <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">Consolidated overview</p><h1 className="max-w-xl text-3xl font-extrabold leading-tight tracking-tight text-brand-navy sm:text-4xl">Business Performance Overview</h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">Monitor vehicle inventory, customer enquiries, sell requests, and import operations in one place.</p></div><div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">Reporting period <strong className="ml-2 text-brand-navy">All time</strong></div></div>
      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">{metrics.map(({ label, icon: Icon, tag }) => <article key={label} className="flex min-h-40 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:min-h-44 sm:p-5"><div className="flex items-start justify-between gap-2"><span className="rounded-lg bg-[#e8ecff] p-2 text-brand-blue"><Icon size={18} aria-hidden="true" /></span><span className="hidden rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600 sm:block">{tag}</span></div><h2 className="mt-5 text-xs font-medium text-slate-600 sm:text-sm">{label}</h2><p className="mt-1 text-2xl font-extrabold tabular-nums text-brand-navy" >{values[label] ?? "-"}</p>{values[label] === null && <span className="mt-1 text-xs text-slate-400">Awaiting data source</span>}</article>)}</section>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(290px,1fr)]"><Panel title="Business activity trend" description="Enquiries and requests over the selected period"><div className="flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-[#fafbff] px-5 text-center"><Activity className="mb-3 text-brand-blue" size={24} aria-hidden="true" /><p className="font-semibold text-brand-navy">Trend data will appear here</p><p className="mt-1 max-w-sm text-sm text-slate-500">The chart will use actual lead, sell request, and import request activity.</p></div></Panel><Panel title="Operational pipeline" description="Requests grouped by current stage"><div className="space-y-3">{["New enquiries", "Under review", "In progress", "Completed"].map((stage, index) => <div key={stage} className="flex items-center justify-between rounded-lg bg-[#f3f5ff] px-4 py-3 text-sm"><span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${index === 3 ? "bg-emerald-500" : "bg-brand-blue"}`} />{stage}</span><span className="font-semibold tabular-nums text-slate-400">—</span></div>)}</div></Panel></div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(290px,1fr)]"><Panel title="Operational alerts" description="Items that need staff attention"><div className="flex min-h-36 items-center gap-4 rounded-lg bg-[#f3f5ff] px-5"><ShieldCheck className="shrink-0 text-brand-blue" size={24} aria-hidden="true" /><div><p className="font-semibold text-brand-navy">Alerts awaiting data</p><p className="mt-1 text-sm text-slate-500">Alerts will use real request status and follow-up data.</p></div></div></Panel><Panel title="Team and locations" description="Operational summary when location data is available"><div className="flex min-h-36 items-center justify-center rounded-lg border border-dashed border-slate-200 px-5 text-center text-sm text-slate-500">Location and staff metrics are pending an approved data source.</div></Panel></div>
      <p className="border-t border-slate-200 pt-5 text-center text-xs text-slate-500">Available vehicles include unpublished inventory; new leads count all-time records. Charts and unsupported modules remain previews.</p>
    </div>
  </AdminShell>;
}
