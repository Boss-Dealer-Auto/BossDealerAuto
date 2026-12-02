"use client";

import { BossSelect } from '@/components/shared/boss-select';
import { useEffect, useState } from "react";
import Link from "next/link";
import { SellPage } from "@/components/admin/sell-flow";
import { StaffSession } from "@/components/admin/staff-session";
import { getStaffToken } from "@/lib/inventory";
import { sellRequest, sellStatuses, type SellList, type SellSummary } from "@/lib/sell-requests";

const label = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/^./, letter => letter.toUpperCase());
export function SellQueue() {
  const [list, setList] = useState<SellList | null>(null); const [summary, setSummary] = useState<SellSummary | null>(null);
  const [query, setQuery] = useState(""); const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => {
    if (!getStaffToken()) return;
    let active = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (query.trim()) params.set("search", query.trim()); if (status) params.set("status", status);
      Promise.all([sellRequest<SellList>(`?${params}`), sellRequest<SellSummary>("/summary")]).then(([items, totals]) => {
        if (active) { setList(items); setSummary(totals); setError(""); }
      }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Could not load seller requests"); }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query, status, page, revision]);
  const cards = [{ name: "New submissions", count: summary?.counts.SUBMITTED }, { name: "Under review", count: summary?.counts.UNDER_REVIEW }, { name: "Inspection required", count: summary?.counts.INSPECTION_REQUIRED }];
  return <SellPage current="queue" title="Sell requests" description="Review vehicles offered by sellers and move each request through assessment.">
    <StaffSession onChange={() => setRevision(n => n + 1)} />
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error} <button onClick={() => setRevision(n => n + 1)} className="underline">Retry</button></p>}
    <div className="grid gap-3 sm:grid-cols-3">{cards.map(card => <article key={card.name} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{card.name}</p><p className="mt-4 text-3xl font-extrabold text-brand-navy">{card.count ?? "-"}</p></article>)}</div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5"><h2 className="text-lg font-bold text-brand-navy">Seller submissions</h2><div className="flex gap-2"><input aria-label="Search seller requests" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Search requests" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" /><BossSelect aria-label="Filter seller status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">All stages</option>{sellStatuses.map(stage => <option key={stage} value={stage}>{label(stage)}</option>)}</BossSelect></div></div>
      <div className="hidden grid-cols-[1fr_1.3fr_1fr_1fr_1fr] gap-4 bg-[#f0f2fc] px-5 py-3 text-xs font-semibold uppercase text-slate-600 md:grid"><span>Reference</span><span>Vehicle</span><span>Seller</span><span>Status</span><span>Received</span></div>
      {list?.items.map(item => <div key={item.id} className="grid gap-2 border-t border-slate-100 px-5 py-4 text-sm md:grid-cols-[1fr_1.3fr_1fr_1fr_1fr] md:gap-4"><Link href={`/dev/admin/sell-requests/detail?id=${item.id}`} className="font-semibold text-brand-blue hover:underline">{item.reference}</Link><span>{item.year} {item.make} {item.model}</span><span>{item.sellerName}</span><span>{label(item.status)}</span><span>{new Date(item.createdAt).toLocaleDateString()}</span></div>)}
      {!list?.items.length && <p className="p-12 text-center text-sm text-slate-500">{loading ? "Loading seller requests…" : error ? "Could not load requests." : "No seller requests to display."}</p>}
      {list && list.total > list.pageSize && <div className="flex justify-end gap-3 border-t p-4 text-sm"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button><span>Page {page} of {Math.ceil(list.total / list.pageSize)}</span><button disabled={page * list.pageSize >= list.total} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button></div>}
    </section>
  </SellPage>;
}
