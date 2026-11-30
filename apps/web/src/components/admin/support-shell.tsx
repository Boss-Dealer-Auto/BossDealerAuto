import Link from "next/link";
import { AdminShell } from "@/components/layout/admin-shell";
import type { ComponentType, ReactNode } from "react";

const tabs = [
  { key: "customers", label: "Customers", href: "/dev/admin/support" },
  { key: "followups", label: "Follow-ups", href: "/dev/admin/support/follow-ups" },
  { key: "cases", label: "Support cases", href: "/dev/admin/support/cases" },
  { key: "aftersales", label: "After-sales", href: "/dev/admin/support/after-sales" },
] as const;
type Section = typeof tabs[number]["key"];

export function SupportShell({ title, description, current, children }: { title: string; description: string; current: Section; children: ReactNode }) {
  return <AdminShell active="Customer support"><div className="space-y-6"><header><p className="text-[11px] font-bold uppercase tracking-[.16em] text-brand-blue">Operations / Customer support</p><h1 className="mt-2 text-3xl font-extrabold text-brand-navy">{title}</h1><p className="mt-2 text-sm text-slate-600">{description}</p></header><nav aria-label="Customer support sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">{tabs.map(tab => <Link key={tab.key} href={tab.href} aria-current={current === tab.key ? "page" : undefined} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold ${current === tab.key ? "border-b-2 border-brand-blue text-brand-blue" : "text-slate-500 hover:text-brand-navy"}`}>{tab.label}</Link>)}</nav>{children}</div></AdminShell>;
}

export function SupportEmpty({ icon: Icon, title, description }: { icon: ComponentType<{ size?: number; className?: string }>; title: string; description: string }) {
  return <div className="flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-[#fafbff] px-6 text-center"><Icon size={27} className="text-brand-blue" /><h2 className="mt-3 font-bold text-brand-navy">{title}</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-500">{description}</p></div>;
}
