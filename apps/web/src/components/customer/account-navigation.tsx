"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront, CircleHelp, ClipboardList, LayoutDashboard, Settings2, Ship } from "lucide-react";

const links = [
  { href: "/account", label: "Overview", icon: LayoutDashboard },
  { href: "/account/selling", label: "Selling requests", icon: CarFront },
  { href: "/account/imports", label: "Import requests", icon: Ship },
  { href: "/account/enquiries", label: "Vehicle enquiries", icon: ClipboardList },
  { href: "/account/settings", label: "My details & settings", icon: Settings2 },
] as const;

export function AccountNavigation() {
  const path = usePathname();
  return <nav aria-label="Customer account" className="min-w-0 self-start lg:sticky lg:top-6">
    <div className="rounded-2xl border border-[#dce4f0] bg-white p-3 shadow-sm">
      <p className="hidden px-3 py-3 text-[11px] font-bold uppercase tracking-[.18em] text-[#53627a] lg:block">My account</p>
      <div className="flex gap-1 overflow-x-auto lg:flex-col">
        {links.map(({ href, label, icon: Icon }) => {
          const active = href === "/account" ? path === href : path === href || path.startsWith(href + "/");
          return <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#004cff] lg:w-full ${active ? "bg-[#edf2ff] text-[#004cff]" : "text-[#253551] hover:bg-[#f7f9fc] hover:text-[#004cff]"}`}>
            <Icon size={17} aria-hidden="true" />{label}
          </Link>;
        })}
      </div>
    </div>
    <Link href="/contact" className="mt-3 hidden items-center gap-2 px-4 py-3 text-sm font-semibold text-[#53627a] hover:text-[#004cff] lg:flex"><CircleHelp size={17}/> Help & support</Link>
  </nav>;
}
