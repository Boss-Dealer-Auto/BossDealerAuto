import Link from "next/link";
import { CheckCircle2, LockKeyhole, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import type { ReactNode } from "react";

export function AuthLayout({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: ReactNode }) {
  return <main className="grid min-h-screen bg-[#f7f8fd] text-brand-navy lg:grid-cols-[minmax(380px,0.9fr)_minmax(0,1.1fr)]">
    <section className="relative hidden overflow-hidden bg-brand-navy px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16" aria-label="Boss Dealer admin workspace">
      <div className="absolute -right-28 -top-28 h-80 w-80 rounded-full border border-white/10" aria-hidden="true" /><div className="absolute -bottom-44 -left-32 h-96 w-96 rounded-full border border-white/10" aria-hidden="true" />
      <Link href="/" className="relative w-fit" aria-label="Boss Dealer Autos home"><BrandLogo light /></Link>
      <div className="relative max-w-md"><span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-widest text-blue-100"><ShieldCheck size={16} /> Staff workspace</span><h2 className="mt-7 text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">Everything your team needs, in one secure place.</h2><p className="mt-5 text-base leading-7 text-blue-100">Manage vehicle listings, customer enquiries, and operations with the access assigned to your role.</p><div className="mt-10 grid gap-4 text-sm text-blue-100"><p className="flex items-center gap-3"><CheckCircle2 size={18} className="text-brand-yellow" /> Staff access controlled by role</p><p className="flex items-center gap-3"><CheckCircle2 size={18} className="text-brand-yellow" /> Activity recorded for accountability</p></div></div>
      <p className="relative text-xs text-blue-200">Boss Dealer Autos · Administrative console</p>
    </section>
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-12 lg:py-10 xl:px-20"><Link href="/" className="w-fit lg:hidden" aria-label="Boss Dealer Autos home"><BrandLogo compact /></Link><div className="flex flex-1 items-center justify-center py-12"><div className="w-full max-w-[460px]"><div className="mb-7 flex h-12 w-12 items-center justify-center rounded-xl bg-[#e8ecff] text-brand-blue"><LockKeyhole size={23} /></div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">{eyebrow}</p><h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1><p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>{children}</div></div><p className="text-center text-xs text-slate-500">Authorised staff only · Having trouble? Contact your Super Admin.</p></div>
  </main>;
}

export const authInput = "mt-2 h-12 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm text-brand-navy outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15";

