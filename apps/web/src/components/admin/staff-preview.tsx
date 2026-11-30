import Link from "next/link";
import { AdminShell } from "@/components/layout/admin-shell";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function StaffPage({ title, description, children, back = false }: { title: string; description: string; children: ReactNode; back?: boolean }) {
  return <AdminShell role="super-admin" active="Users & roles"><div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div>{back && <Link href="/dev/admin/staff" className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-blue"><ArrowLeft size={16} /> Staff directory</Link>}<p className="text-[11px] font-bold uppercase tracking-[.16em] text-brand-blue">Admin console / Users & roles</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-brand-navy">{title}</h1><p className="mt-2 text-sm text-slate-600">{description}</p></div></div>
    {children}
  </div></AdminShell>;
}

export function StaffTabs({ current }: { current: "directory" | "roles" | "access" | "audit" }) {
  return <nav className="flex gap-2 overflow-x-auto border-b border-slate-200" aria-label="Staff administration">{[{ key: "directory", label: "Staff directory", href: "/dev/admin/staff" }, { key: "roles", label: "Roles & permissions", href: "/dev/admin/staff/roles" }, { key: "access", label: "Access controls", href: "/dev/admin/staff/access" }, { key: "audit", label: "Audit history", href: "/dev/admin/staff/audit" }].map(tab => <Link key={tab.key} href={tab.href} aria-current={current === tab.key ? "page" : undefined} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold ${current === tab.key ? "border-b-2 border-brand-blue text-brand-blue" : "text-slate-500"}`}>{tab.label}</Link>)}</nav>;
}
