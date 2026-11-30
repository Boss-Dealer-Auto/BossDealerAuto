'use client';

import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  AdminRequestError,
  adminRequest,
  getStaffToken,
  setStaffToken,
} from '@/lib/admin-foundation';

const publicPaths = [
  '/dev/admin/login',
  '/dev/admin/accept-invitation',
  '/dev/admin/mfa',
  '/dev/admin/mfa/setup',
  '/dev/admin/reset-password',
  '/dev/admin/reset-password/confirm',
  '/dev/admin/session-expired',
];

function AdminLayoutFallback() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#f8f7fd] px-4 text-brand-navy"
      role="status"
    >
      <p className="text-sm font-semibold">Checking your session…</p>
    </main>
  );
}

function AdminLayoutContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [verifiedToken, setVerifiedToken] = useState('');
  const [state, setState] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [retry, setRetry] = useState(0);
  const isPublic = publicPaths.includes(pathname);

  useEffect(() => {
    if (isPublic) return;
    const token = getStaffToken();
    if (!token) {
      router.replace('/dev/admin/login');
      return;
    }
    if (verifiedToken === token) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setState('checking');
    });
    void adminRequest('auth/me')
      .then(() => {
        if (active && getStaffToken() === token) {
          setVerifiedToken(token);
          setState('ready');
        }
      })
      .catch((cause) => {
        if (!active || getStaffToken() !== token) return;
        if (cause instanceof AdminRequestError && cause.status === 401) {
          setStaffToken('');
          setVerifiedToken('');
          router.replace('/dev/admin/login?expired=1');
        } else setState('unavailable');
      });
    return () => {
      active = false;
    };
  }, [isPublic, pathname, router, retry, verifiedToken]);

  useEffect(() => {
    if (isPublic) return;
    function expired(event: Event) {
      if ((event as CustomEvent<string>).detail !== getStaffToken()) return;
      setStaffToken('');
      setVerifiedToken('');
      router.replace('/dev/admin/login?expired=1');
    }
    window.addEventListener('staff-session-expired', expired);
    return () => window.removeEventListener('staff-session-expired', expired);
  }, [isPublic, router]);

  if (isPublic) return children;
  if (state === 'ready' && verifiedToken && verifiedToken === getStaffToken()) return children;
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#f8f7fd] px-4 text-brand-navy"
      role="status"
    >
      {state === 'unavailable' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="font-bold">Could not verify your session</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your connection may be temporarily unavailable.
          </p>
          <button
            type="button"
            onClick={() => {
              setState('checking');
              setRetry((value) => value + 1);
            }}
            className="mt-4 rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      ) : (
        <p className="text-sm font-semibold">Checking your session…</p>
      )}
    </main>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminLayoutFallback />}>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}
