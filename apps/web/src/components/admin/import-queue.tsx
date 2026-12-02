"use client";

import { BossSelect } from '@/components/shared/boss-select';
import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/layout/admin-shell";
import { ImportTabs, importStages } from "@/components/admin/import-flow";
import { StaffSession } from "@/components/admin/staff-session";
import { getStaffToken } from "@/lib/inventory";
import { importsRequest, type ImportList, type ImportSummary } from "@/lib/imports";

export function ImportQueue() {
  const [list, setList] = useState<ImportList | null>(null); const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [search, setSearch] = useState(""); const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0); const [error, setError] = useState(""); const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!getStaffToken()) return;
    let active = true;
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (search.trim()) query.set("search", search.trim()); if (status) query.set("status", status);
      Promise.all([importsRequest<ImportList>(`?${query}`), importsRequest<ImportSummary>("/summary")]).then(([rows, counts]) => {
        if (active) { setList(rows); setSummary(counts); setError(""); }
      }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Could not load requests"); }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [page, search, status, revision]);
  const cards = [{ label: "New requests", count: summary?.counts.SUBMITTED }, { label: "In progress", count: summary ? summary.total - summary.counts.SUBMITTED - summary.counts.DELIVERED - summary.counts.READY_FOR_COLLECTION : undefined }, { label: "Ready for collection", count: summary?.counts.READY_FOR_COLLECTION }];
  return <AdminShell active="Import requests"><div className="space-y-6">
    <div><p className="text-[11px] font-bold uppercase tracking-[.16em] text-brand-blue">Operations / Import desk</p><h1 className="mt-2 text-3xl font-extrabold text-brand-navy">Import requests</h1><p className="mt-2 text-sm text-slate-600">Review customer requests and follow each vehicle through sourcing, shipment, and delivery.</p></div>
    <ImportTabs current="queue" /><StaffSession onChange={() => setRevision(n => n + 1)} />
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error} <button onClick={() => setRevision(n => n + 1)} className="underline">Retry</button></p>}
    <div className="grid gap-3 sm:grid-cols-3">{cards.map(card => <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{card.label}</p><p className="mt-4 text-3xl font-extrabold text-brand-navy">{card.count ?? "-"}</p></div>)}</div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" aria-label="Import request queue"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5"><h2 className="font-bold text-brand-navy">Request queue</h2><div className="flex flex-wrap gap-2"><input aria-label="Search requests" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search requests" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" /><BossSelect aria-label="Filter status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">All statuses</option>{importStages.map(stage => <option key={stage.code} value={stage.code}>{stage.label}</option>)}</BossSelect></div></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-[#f0f2fc] text-[11px] uppercase tracking-wider text-slate-600"><tr>{["Reference", "Customer", "Vehicle preference", "Budget", "Status", "Received"].map(heading => <th key={heading} className="px-5 py-4">{heading}</th>)}</tr></thead><tbody>{list?.items.map(item => <tr key={item.id} className="border-t border-slate-100"><td className="px-5 py-4"><Link className="font-semibold text-brand-blue hover:underline" href={`/dev/admin/import-requests/detail?id=${item.id}`}>{item.reference}</Link><Link className="ml-3 text-xs text-brand-blue hover:underline" href={`/dev/admin/import-requests/assignment?id=${item.id}`}>Assign</Link></td><td className="px-5 py-4">{item.customerName}</td><td className="px-5 py-4">{item.preferredMake} {item.preferredModel}</td><td className="px-5 py-4">{item.budgetMin || item.budgetMax ? `${item.currency} ${item.budgetMin ?? "-"} – ${item.budgetMax ?? "-"}` : "-"}</td><td className="px-5 py-4">{importStages.find(stage => stage.code === item.status)?.label}</td><td className="px-5 py-4">{new Date(item.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{!list?.items.length && <p className="p-10 text-center text-sm text-slate-500">{loading ? "Loading requests…" : error ? "Could not load requests." : "No import requests to display."}</p>}</div>
      {list && list.total > list.pageSize && <div className="flex justify-end gap-3 border-t p-4 text-sm"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button><span>Page {page} of {Math.ceil(list.total / list.pageSize)}</span><button disabled={page * list.pageSize >= list.total} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button></div>}
    </section>
  </div></AdminShell>;
}
