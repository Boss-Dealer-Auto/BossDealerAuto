import Link from "next/link";
import { ArrowRight, UserRound, Users } from "lucide-react";
import { SupportShell, SupportEmpty } from "@/components/admin/support-shell";

export default function Page() {
  return <SupportShell current="customers" title="Customer directory" description="A future home for customer relationships across enquiries, imports, sales, and support.">
    <div className="grid gap-3 sm:grid-cols-3">{["Customer records", "Open support cases", "Follow-ups due"].map(label => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-4 text-3xl font-extrabold text-brand-navy">—</p><p className="mt-1 text-xs text-slate-500">Awaiting customer records</p></article>)}</div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-200 p-5"><h2 className="text-lg font-bold text-brand-navy">Customers</h2><p className="mt-1 text-sm text-slate-500">Search and filters will use a dedicated customer directory API.</p></div><div className="hidden grid-cols-4 gap-4 bg-[#f0f2fc] px-5 py-3 text-xs font-semibold uppercase text-slate-600 sm:grid"><span>Customer</span><span>Contact</span><span>Last activity</span><span>Relationship</span></div><div className="p-5"><SupportEmpty icon={Users} title="Customer records are not available yet" description="Leads and import requests cannot be treated as a unified customer profile without identity matching and privacy rules." /></div></section>
    <Link href="/dev/admin/support/profile" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue hover:underline"><UserRound size={16} /> Review customer profile layout <ArrowRight size={15} /></Link>
  </SupportShell>;
}
