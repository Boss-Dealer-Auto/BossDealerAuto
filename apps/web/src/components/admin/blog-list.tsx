"use client";

import { BossSelect } from '@/components/shared/boss-select';
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { StaffSession } from "@/components/admin/staff-session";
import { getStaffToken } from "@/lib/inventory";
import { blogRequest, type BlogList, type BlogSummary } from "@/lib/blog";

export function BlogListScreen() {
  const [list, setList] = useState<BlogList | null>(null); const [summary, setSummary] = useState<BlogSummary | null>(null);
  const [query, setQuery] = useState(""); const [status, setStatus] = useState(""); const [page, setPage] = useState(1); const [revision, setRevision] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => {
    if (!getStaffToken()) return;
    let active = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" }); if (query.trim()) params.set("search", query.trim()); if (status) params.set("status", status);
      Promise.all([blogRequest<BlogList>(`/posts?${params}`), blogRequest<BlogSummary>("/summary")]).then(([posts, counts]) => { if (active) { setList(posts); setSummary(counts); setError(""); } }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Could not load posts"); }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query, status, page, revision]);
  return <AdminShell active="Blog"><div className="space-y-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Content workspace</p><h1 className="mt-2 text-3xl font-bold text-brand-navy">Blog & content</h1><p className="mt-2 text-sm text-slate-500">Plan articles, review drafts, and manage published stories.</p></div><Link href="/dev/admin/blog/new" className="inline-flex items-center gap-2 rounded-lg bg-brand-blue px-4 py-3 text-sm font-semibold text-white"><Plus size={17} />New post</Link></div>
    <StaffSession onChange={() => setRevision(n => n + 1)} />
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error} <button className="underline" onClick={() => setRevision(n => n + 1)}>Retry</button></p>}
    <div className="grid gap-3 sm:grid-cols-3">{[["All posts", summary?.total], ["Drafts", summary?.counts.DRAFT], ["Published", summary?.counts.PUBLISHED]].map(([name, count]) => <div key={name} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{name}</p><p className="mt-3 text-xl font-bold text-brand-navy">{count ?? "-"}</p></div>)}</div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><h2 className="font-semibold text-brand-navy">Posts</h2><div className="flex gap-2"><input aria-label="Search posts" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Search posts" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" /><BossSelect aria-label="Filter posts" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">All statuses</option><option value="DRAFT">Drafts</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></BossSelect></div></div>
      {list?.items.map(post => <div key={post.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-sm"><div><Link href={`/dev/admin/blog/${post.id}`} className="font-semibold text-brand-navy hover:text-brand-blue hover:underline">{post.title}</Link><p className="mt-1 text-xs text-slate-500">{post.category?.name ?? "Uncategorized"} · Updated {new Date(post.updatedAt).toLocaleDateString()}</p></div><span className="rounded-full bg-[#edf0ff] px-3 py-1 text-xs font-semibold text-brand-blue">{post.status}</span></div>)}
      {!list?.items.length && <p className="p-12 text-center text-sm text-slate-500">{loading ? "Loading posts…" : error ? "Could not load posts." : "No posts found. Create a draft to get started."}</p>}
      {list && list.total > list.pageSize && <div className="flex justify-end gap-3 border-t p-4 text-sm"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button><span>Page {page} of {Math.ceil(list.total / list.pageSize)}</span><button disabled={page * list.pageSize >= list.total} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button></div>}
    </section>
  </div></AdminShell>;
}
