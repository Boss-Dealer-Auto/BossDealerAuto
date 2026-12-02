"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { BarChart3, BookOpen, CarFront, ClipboardList, FileInput, LayoutDashboard, LifeBuoy, Menu, Settings, Users, X } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { AccountMenu } from "@/components/admin/account-menu";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Vehicles", icon: CarFront },
  { label: "Leads", icon: Users },
  { label: "Sell requests", icon: ClipboardList },
  { label: "Import requests", icon: FileInput },
  { label: "Customer support", icon: LifeBuoy },
  { label: "Blog", icon: BookOpen },
  { label: "Users & roles", icon: Users },
  { label: "Reports & analytics", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

export type AdminRole = "super-admin" | "sales" | "content";
const roleLabels: Record<AdminRole, string> = { "super-admin": "Super Admin", sales: "Sales/Admin Staff", content: "Content Admin" };
const roleSections: Record<AdminRole, string[]> = {
  "super-admin": navigation.map(item => item.label),
  sales: ["Dashboard", "Vehicles", "Leads", "Sell requests", "Import requests", "Customer support"],
  content: ["Dashboard", "Blog"],
};
function sectionHref(label: string, role: AdminRole) {
  if (label === "Dashboard") return `/dev/admin/${role}`;
  if (label === "Vehicles") return "/dev/admin/vehicles";
  if (label === "Leads") return `/dev/admin/leads?role=${role}`;
  if (label === "Sell requests") return "/dev/admin/sell-requests";
  if (label === "Import requests") return "/dev/admin/import-requests";
  if (label === "Customer support") return "/dev/admin/support";
  if (label === "Blog") return "/dev/admin/blog";
  if (label === "Users & roles") return "/dev/admin/staff";
  if (label === "Reports & analytics") return "/dev/admin/reports";
  if (label === "Settings") return "/dev/admin/settings";
  return null;
}

const previewRoleKey = "boss-dealer-preview-role";
function isAdminRole(value: string | null): value is AdminRole {
  return value === "super-admin" || value === "sales" || value === "content";
}

export function AdminShell({ children, active = "Dashboard", role }: { children: ReactNode; active?: string; role?: AdminRole }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [savedRole, setSavedRole] = useState<AdminRole>("super-admin");
  const accountRole = useCallback((nextRole: AdminRole) => setSavedRole(nextRole), []);
  useEffect(() => {
    const stored = window.sessionStorage.getItem(previewRoleKey);
    if (isAdminRole(stored)) queueMicrotask(() => setSavedRole(stored));
  }, []);
  useEffect(() => {
    if (role) window.sessionStorage.setItem(previewRoleKey, role);
  }, [role]);
  const currentRole = role ?? savedRole;
  function rememberRole(nextRole: AdminRole) {
    window.sessionStorage.setItem(previewRoleKey, nextRole);
    setSavedRole(nextRole);
  }

  return (
    <div className="min-h-screen bg-[#f8f7fd] text-[#131b2e] lg:flex">
      {menuOpen && <button className="fixed inset-0 z-30 bg-brand-navy/50 lg:hidden" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`${menuOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white text-brand-navy transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0`} aria-label="Admin navigation">
        <div className="flex min-h-24 shrink-0 items-center justify-between border-b border-slate-100 px-6 py-5">
          <Link href="/dev/admin" className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue" aria-label="Boss Dealer Autos admin home"><BrandLogo compact /></Link>
          <button className="rounded-md p-2 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-blue lg:hidden" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>
        <div className="mx-4 mt-5 rounded-md bg-[#f0f1ff] px-3 py-2 text-[10px] font-bold uppercase tracking-[.14em] text-brand-navy">● Phase 1 / Metrics</div>
        <div className="shrink-0 px-6 pb-2 pt-6 text-[11px] font-bold uppercase tracking-[.16em] text-slate-400">Workspace</div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 pb-4" aria-label="Sections">
          {navigation.filter(({ label }) => roleSections[currentRole].includes(label)).map(({ label, icon: Icon }) => {
            const className = `flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium ${active === label ? "bg-[#edf0ff] text-brand-blue" : "text-slate-700"}`;
            const href = sectionHref(label, currentRole);
            return href ? <Link key={label} href={href} className={className} aria-current={active === label ? "page" : undefined} onClick={() => { rememberRole(currentRole); setMenuOpen(false); }}><Icon size={17} aria-hidden="true" />{label}</Link> : <div key={label} className={className} aria-disabled="true"><Icon size={17} aria-hidden="true" />{label}</div>;
          })}
        </nav>
        <div className="m-4 shrink-0 rounded-lg bg-[#f0f1ff] px-4 py-4 text-xs text-brand-navy"><strong className="block text-[10px] uppercase tracking-widest">{roleLabels[currentRole]} preview</strong><span className="mt-2 block text-slate-600">Live dashboard integration pending.</span></div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3"><button className="shrink-0 rounded-lg border border-slate-200 p-2 focus-visible:outline-2 focus-visible:outline-brand-blue lg:hidden" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Menu size={20} /></button><span className="truncate text-sm text-slate-500">Workspace <span className="mx-2">/</span> <strong className="font-semibold text-brand-navy">{active}</strong></span></div>
          <AccountMenu onRole={accountRole} />
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 pb-24 sm:px-8 lg:py-10">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-20 flex gap-1 overflow-x-auto overscroll-x-contain border-t border-slate-200 bg-white px-2 py-2 lg:hidden" aria-label="Mobile preview sections">{navigation.filter(({ label }) => roleSections[currentRole].includes(label)).map(({ label, icon: Icon }) => { const content = <><Icon size={18} aria-hidden="true" />{label === "Import requests" ? "Imports" : label === "Sell requests" ? "Sell" : label === "Reports & analytics" ? "Reports" : label === "Customer support" ? "Support" : label === "Users & roles" ? "Staff" : label}</>; const className = `flex min-w-16 shrink-0 flex-col items-center gap-1 rounded-lg px-2 py-1 text-center text-[10px] focus-visible:outline-2 focus-visible:outline-brand-blue ${active === label ? "bg-[#edf0ff] text-brand-blue" : "text-slate-500"}`; const href = sectionHref(label, currentRole); return href ? <Link key={label} href={href} className={className} aria-current={active === label ? "page" : undefined} onClick={() => rememberRole(currentRole)}>{content}</Link> : <span key={label} className={className} aria-disabled="true">{content}</span>; })}</nav>
      </div>
    </div>
  );
}

