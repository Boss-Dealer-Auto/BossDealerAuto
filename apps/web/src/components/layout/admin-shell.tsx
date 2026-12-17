'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CarFront,
  ClipboardList,
  FileInput,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { NotificationInbox } from '@/components/shared/notification-inbox';
import { AccountMenu } from '@/components/admin/account-menu';

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'My Work', icon: ClipboardList },
  { label: 'Vehicles', icon: CarFront },
  { label: 'Leads', icon: Users },
  { label: 'Sell requests', icon: ClipboardList },
  { label: 'Import requests', icon: FileInput },
  { label: 'Customer support', icon: LifeBuoy },
  { label: 'Blog', icon: BookOpen },
  { label: 'Users & roles', icon: Users },
  { label: 'Reports & analytics', icon: BarChart3 },
  { label: 'Settings', icon: Settings },
];

export type AdminRole = 'super-admin' | 'sales' | 'content';
const roleLabels: Record<AdminRole, string> = {
  'super-admin': 'Super Admin',
  sales: 'Sales/Admin Staff',
  content: 'Content Admin',
};
const roleSections: Record<AdminRole, string[]> = {
  'super-admin': navigation.map((item) => item.label),
  sales: [
    'Dashboard',
    'My Work',
    'Vehicles',
    'Leads',
    'Sell requests',
    'Import requests',
    'Customer support',
  ],
  content: ['Dashboard', 'My Work', 'Blog'],
};
function sectionHref(label: string, role: AdminRole) {
  if (label === 'Dashboard') return `/dev/admin/${role}`;
  if (label === 'My Work') return '/dev/admin/my-work';
  if (label === 'Vehicles') return '/dev/admin/vehicles';
  if (label === 'Leads') return `/dev/admin/leads?role=${role}`;
  if (label === 'Sell requests') return '/dev/admin/sell-requests';
  if (label === 'Import requests') return '/dev/admin/import-requests';
  if (label === 'Customer support') return '/dev/admin/support';
  if (label === 'Blog') return '/dev/admin/blog';
  if (label === 'Users & roles') return '/dev/admin/staff';
  if (label === 'Reports & analytics') return '/dev/admin/reports';
  if (label === 'Settings') return '/dev/admin/settings';
  return null;
}

const navigationGroups = [
  { label: 'Overview', sections: ['Dashboard', 'My Work'] },
  {
    label: 'Dealership',
    sections: ['Vehicles', 'Leads', 'Sell requests', 'Import requests', 'Customer support'],
  },
  { label: 'Management', sections: ['Blog', 'Users & roles', 'Reports & analytics', 'Settings'] },
];
const previewRoleKey = 'boss-dealer-preview-role';
function isAdminRole(value: string | null): value is AdminRole {
  return value === 'super-admin' || value === 'sales' || value === 'content';
}

export function AdminShell({
  children,
  active = 'Dashboard',
  role,
}: {
  children: ReactNode;
  active?: string;
  role?: AdminRole;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menuOpen || window.matchMedia('(min-width: 1024px)').matches) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusable = () =>
      Array.from(
        drawerRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex="0"]',
        ) ?? [],
      ).filter(
        (element) =>
          element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden',
      );
    focusable()[0]?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
      }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    const desktop = window.matchMedia('(min-width: 1024px)');
    function resized() {
      if (desktop.matches) setMenuOpen(false);
    }
    desktop.addEventListener('change', resized);
    document.addEventListener('keydown', keydown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', keydown);
      desktop.removeEventListener('change', resized);
      previousFocus?.focus();
    };
  }, [menuOpen]);
  const [savedRole, setSavedRole] = useState<AdminRole>('super-admin');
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
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <a
        href="#staff-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand-navy focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      {menuOpen && (
        <button
          className="fixed inset-0 z-30 bg-brand-navy/50 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        ref={drawerRef}
        id="staff-navigation"
        className={`${menuOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'} fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white text-brand-navy transition-transform lg:sticky lg:top-0 lg:h-screen lg:visible lg:translate-x-0`}
        aria-label="Admin navigation"
      >
        <div className="flex min-h-24 shrink-0 items-center justify-between border-b border-slate-100 px-6 py-5">
          <Link
            href="/dev/admin"
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
            aria-label="Boss Dealer Autos admin home"
          >
            <BrandLogo compact />
          </Link>
          <button
            className="rounded-md p-2 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-blue lg:hidden"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4"
          aria-label="Sections"
        >
          {navigationGroups.map((group) => {
            const items = navigation.filter(
              ({ label }) =>
                group.sections.includes(label) && roleSections[currentRole].includes(label),
            );
            if (!items.length) return null;
            return (
              <div key={group.label} className="mb-5 last:mb-0">
                <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.12em] text-slate-400">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {items.map(({ label, icon: Icon }) => {
                    const href = sectionHref(label, currentRole);
                    if (!href) return null;
                    return (
                      <Link
                        key={label}
                        href={href}
                        className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-blue ${active === label ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-brand-navy'}`}
                        aria-current={active === label ? 'page' : undefined}
                        onClick={() => {
                          rememberRole(currentRole);
                          setMenuOpen(false);
                        }}
                      >
                        <Icon size={16} aria-hidden="true" />
                        {label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-slate-100 px-6 py-4">
          <p className="text-xs font-semibold text-brand-navy">{roleLabels[currentRole]}</p>
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-2 text-xs text-slate-500 hover:text-brand-blue"
          >
            View customer website <ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              className="shrink-0 rounded-lg border border-slate-200 p-2 focus-visible:outline-2 focus-visible:outline-brand-blue lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="staff-navigation"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={20} />
            </button>
            <span className="truncate text-sm text-slate-500">
              <span className="hidden sm:inline">
                Workspace <span className="mx-2">/</span>{' '}
              </span>
              <strong className="font-semibold text-brand-navy">{active}</strong>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <NotificationInbox staff />
            <AccountMenu onRole={accountRole} />
          </div>
        </header>
        <main
          id="staff-main"
          tabIndex={-1}
          className="mx-auto max-w-[1440px] px-4 py-6 pb-10 sm:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
