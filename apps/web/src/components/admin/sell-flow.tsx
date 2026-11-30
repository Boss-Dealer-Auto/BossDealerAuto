import Link from "next/link";
import { AdminShell } from "@/components/layout/admin-shell";
import type { ReactNode } from "react";

export const sellStages = ["Submitted", "Under review", "Inspection required", "Offer made", "Accepted", "Rejected", "Completed"];

export function SellPage({ title, description, current, children, id }: { title: string; description: string; current: "queue" | "detail"; children: ReactNode; id?: string }) {
  return <AdminShell active="Sell requests"><div className="space-y-6"><header><p className="text-[11px] font-bold uppercase tracking-[.16em] text-brand-blue">Operations / Seller intake</p><h1 className="mt-2 text-3xl font-extrabold text-brand-navy">{title}</h1><p className="mt-2 text-sm text-slate-600">{description}</p></header><nav aria-label="Sell requests" className="flex gap-1 overflow-x-auto border-b border-slate-200"><Link href="/dev/admin/sell-requests" aria-current={current === "queue" ? "page" : undefined} className={`px-4 py-3 text-sm font-semibold ${current === "queue" ? "border-b-2 border-brand-blue text-brand-blue" : "text-slate-500"}`}>Request queue</Link><Link href={id ? `/dev/admin/sell-requests/detail?id=${encodeURIComponent(id)}` : "/dev/admin/sell-requests/detail"} aria-current={current === "detail" ? "page" : undefined} className={`px-4 py-3 text-sm font-semibold ${current === "detail" ? "border-b-2 border-brand-blue text-brand-blue" : "text-slate-500"}`}>Review</Link></nav>{children}</div></AdminShell>;
}
