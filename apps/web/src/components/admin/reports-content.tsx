"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, CarFront, FileInput, Users } from "lucide-react";
import { ReportsShell, ReportMetric, ReportPending, type ReportSection } from "@/components/admin/reports-shell";
import { inventoryRequest, type VehicleSummary } from "@/lib/inventory";
import { leadsRequest, type LeadSummary } from "@/lib/leads";
import { importsRequest, type ImportSummary } from "@/lib/imports";

type Data = { vehicles: VehicleSummary | null; leads: LeadSummary | null; imports: ImportSummary | null };
const sections = {
  overview: { title: "Reports & analytics", description: "A snapshot of inventory, customer leads, and import requests." },
  inventory: { title: "Vehicle & inventory analytics", description: "Track the current stock and publication pipeline." },
  leads: { title: "Leads & sales reporting", description: "Review enquiry stages and outcomes from the live pipeline." },
  imports: { title: "Import operations analytics", description: "See how requests are distributed across import milestones." },
} as const;

export function ReportsContent({ section }: { section: ReportSection }) {
  const [data, setData] = useState<Data>({ vehicles: null, leads: null, imports: null });
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    const jobs = section === "overview" ? ["vehicles", "leads", "imports"] : [section === "inventory" ? "vehicles" : section];
    const results = await Promise.allSettled(jobs.map(job => job === "vehicles" ? inventoryRequest<VehicleSummary>("/summary") : job === "leads" ? leadsRequest<LeadSummary>("/summary") : importsRequest<ImportSummary>("/summary")));
    const next: Data = { vehicles: null, leads: null, imports: null };
    results.forEach((result, index) => { if (result.status === "fulfilled") { const key = jobs[index]; if (key === "vehicles") next.vehicles = result.value as VehicleSummary; if (key === "leads") next.leads = result.value as LeadSummary; if (key === "imports") next.imports = result.value as ImportSummary; } });
    setData(next);
    if (results.some(result => result.status === "rejected")) setError("Some report summaries could not load. Check your connection and access, then retry.");
    setLoading(false);
  }, [section]);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);
  const v = data.vehicles, l = data.leads, i = data.imports;
  const cards = section === "overview" ? [
    { label: "Vehicles in inventory", value: v?.total ?? null }, { label: "Customer leads", value: l?.total ?? null }, { label: "Import requests", value: i?.total ?? null },
  ] : section === "inventory" ? [
    { label: "Total vehicles", value: v?.total ?? null }, { label: "Available", value: v?.counts.AVAILABLE ?? null }, { label: "Reserved", value: v?.counts.RESERVED ?? null }, { label: "Draft", value: v?.counts.DRAFT ?? null }, { label: "Sold", value: v?.counts.SOLD ?? null },
  ] : section === "leads" ? [
    { label: "Total leads", value: l?.total ?? null }, { label: "New", value: l?.counts.NEW ?? null }, { label: "Contacted", value: l?.counts.CONTACTED ?? null }, { label: "Negotiating", value: l?.counts.NEGOTIATING ?? null }, { label: "Won", value: l?.counts.WON ?? null }, { label: "Lost", value: l?.counts.LOST ?? null },
  ] : [
    { label: "Total requests", value: i?.total ?? null }, { label: "Submitted", value: i?.counts.SUBMITTED ?? null }, { label: "Under review", value: i?.counts.UNDER_REVIEW ?? null }, { label: "Sourcing", value: i?.counts.SOURCING ?? null }, { label: "Shipping", value: i?.counts.SHIPPING ?? null }, { label: "Delivered", value: i?.counts.DELIVERED ?? null },
  ];
  return <ReportsShell current={section} {...sections[section]}>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-[#f0f3ff] px-4 py-3 text-xs text-brand-navy"><span><strong>Current snapshot</strong> · Counts reflect all-time records; period comparisons are not yet available.</span><span className="rounded-full bg-white px-2 py-1 font-semibold text-brand-blue">LIVE SUMMARIES</span></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error} <button type="button" onClick={() => void load()} className="font-semibold underline">Retry</button></p>}
    <section aria-label="Report summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(card => <ReportMetric key={card.label} {...card} hint={loading ? "Loading…" : card.value === null ? "Unavailable" : "All time"} />)}</section>
    {section === "overview" ? <section className="grid gap-4 md:grid-cols-3" aria-label="Report categories">{[{ title: "Inventory", href: "/dev/admin/reports/inventory", icon: CarFront }, { title: "Leads & sales", href: "/dev/admin/reports/leads", icon: Users }, { title: "Import operations", href: "/dev/admin/reports/imports", icon: FileInput }].map(({ title, href, icon: Icon }) => <Link key={title} href={href} className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-blue/40"><span className="flex items-center gap-3 font-semibold text-brand-navy"><Icon size={19} className="text-brand-blue" />{title}</span><ArrowRight size={17} className="text-brand-blue transition group-hover:translate-x-1" /></Link>)}</section> : null}
    <div className="grid gap-5 xl:grid-cols-2"><ReportPending title="Trend over time" description="A time-series reporting endpoint is needed before a trend chart or reporting-period filter can show accurate figures." /><ReportPending title="Breakdown and comparisons" description="Historical and segmented metrics need an agreed definition and API response. Current cards show only live status counts." /></div>
    {section === "overview" && <ReportPending title="Reports & exports" description="Downloadable CSV or PDF reports require a server-side export endpoint and a defined set of fields, permissions, and date filters." />}
    <p className="border-t border-slate-200 pt-4 text-xs text-slate-500"><BarChart3 size={15} className="mr-1 inline text-brand-blue" />These figures describe records in the system, not revenue, conversion rate, staff performance, or completed sales totals.</p>
  </ReportsShell>;
}
