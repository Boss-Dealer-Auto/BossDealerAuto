'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, LogOut, Settings, ShieldCheck } from 'lucide-react';
import {
  adminRequest,
  getStaffToken,
  setStaffToken,
  type StaffAccount,
} from '@/lib/admin-foundation';

export function AccountMenu({
  onRole,
}: {
  onRole?: (role: 'super-admin' | 'sales' | 'content') => void;
}) {
  const router = useRouter();
  const [account, setAccount] = useState<StaffAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        menuRef.current?.removeAttribute('open');
        return;
      }
      if (event instanceof MouseEvent && !menuRef.current?.contains(event.target as Node))
        menuRef.current?.removeAttribute('open');
    }
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setMounted(true);
    });
    const token = getStaffToken();
    if (!token) return;
    adminRequest<StaffAccount>('auth/me')
      .then((person) => {
        if (!active || getStaffToken() !== token) return;
        setAccount(person);
        const codes = person.roles.map((role) => role.code);
        onRole?.(
          codes.includes('super_admin')
            ? 'super-admin'
            : codes.includes('sales_admin_staff')
              ? 'sales'
              : 'content',
        );
      })
      .catch(() => {
        if (active) setError('Could not load your account.');
      });
    return () => {
      active = false;
    };
  }, [onRole]);

  async function signOut() {
    setBusy(true);
    try {
      if (getStaffToken()) await adminRequest('auth/logout', { method: 'POST' });
    } catch {
      /* An expired session still needs to be cleared locally. */
    } finally {
      setStaffToken('');
      setAccount(null);
      setBusy(false);
      router.replace('/dev/admin/login');
    }
  }

  if (mounted && !getStaffToken())
    return (
      <Link href="/dev/admin/login" className="text-sm font-semibold text-brand-blue">
        Sign in
      </Link>
    );
  const initials =
    account?.fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'BD';
  return (
    <details ref={menuRef} className="group relative" aria-label="Staff account menu">
      <summary
        className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-brand-blue [&::-webkit-details-marker]:hidden"
        aria-label="Open account menu"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-blue text-xs font-bold text-white">
          {initials}
        </span>
        <ChevronDown size={16} className="text-slate-500 transition group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-3 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e8ecff] text-brand-blue">
            <ShieldCheck size={19} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-brand-navy">
              {account?.fullName || 'Staff account'}
            </p>
            <p className="text-xs text-slate-500">
              {account?.roles.map((role) => role.name).join(', ') || 'Loading role…'}
            </p>
            <p className="mt-1 truncate text-xs text-slate-500">{account?.email || error}</p>
          </div>
        </div>
        <Link
          href="/dev/admin/security"
          className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-brand-navy hover:bg-[#f0f3ff]"
        >
          <Settings size={16} /> Account & security
        </Link>
        <button
          type="button"
          disabled={busy}
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-brand-navy hover:bg-[#f0f3ff] disabled:opacity-50"
        >
          <LogOut size={16} /> {busy ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </details>
  );
}
