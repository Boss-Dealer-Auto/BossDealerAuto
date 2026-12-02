'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown, ClipboardList, LogOut, Settings2, Ship, UserRound } from 'lucide-react';
import { customerRequest, customerToken, CUSTOMER_TOKEN_KEY } from '@/lib/customer-account';

export function CustomerAccountMenu() {
  const path = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [name, setName] = useState('');
  useEffect(() => {
    const token = customerToken();
    const timer = window.setTimeout(() => setSignedIn(Boolean(token)), 0);
    if (token) void customerRequest<{ fullName: string | null; email: string }>('me').then(account => setName(account.fullName?.split(' ')[0] || account.email)).catch(() => {});
    return () => window.clearTimeout(timer);
  }, [path]);
  async function logout() {
    try { await customerRequest('auth/logout', { method: 'POST' }); } catch { /* Clear an expired local session too. */ }
    sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
    setSignedIn(false); setName(''); router.replace('/'); router.refresh();
  }
  const item = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-brand-navy outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-brand-blue';
  return <Menu.Root><Menu.Trigger aria-label="Customer account menu" className="inline-flex min-h-11 max-w-44 items-center justify-center gap-2 rounded-xl border border-site-line bg-white px-3 text-brand-navy hover:border-brand-blue focus-visible:outline-2 focus-visible:outline-brand-blue"><UserRound size={18}/><span className="hidden max-w-24 truncate text-sm font-semibold sm:inline">{name || 'My account'}</span><ChevronDown size={15} className="hidden sm:block"/></Menu.Trigger><Menu.Portal><Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50"><Menu.Popup className="w-64 rounded-2xl border border-site-line bg-white p-2 shadow-xl outline-none"><div className="border-b border-site-line px-3 py-3"><p className="text-xs font-bold uppercase tracking-widest text-brand-blue">{signedIn ? 'Your garage' : 'Welcome'}</p><p className="mt-1 truncate text-sm font-semibold text-brand-navy">{signedIn ? name || 'Customer account' : 'Your Boss Dealer account'}</p></div>{signedIn ? <><Menu.Item className={item} onClick={() => router.push('/account')}><UserRound size={17}/> Account overview</Menu.Item><Menu.Item className={item} onClick={() => router.push('/account#selling')}><ClipboardList size={17}/> Selling requests</Menu.Item><Menu.Item className={item} onClick={() => router.push('/account#imports')}><Ship size={17}/> Import requests</Menu.Item><Menu.Item className={item} onClick={() => router.push('/account/settings')}><Settings2 size={17}/> My details & settings</Menu.Item><div className="mt-1 border-t border-site-line pt-1"><Menu.Item className={item} onClick={() => void logout()}><LogOut size={17}/> Sign out</Menu.Item></div></> : <><Menu.Item className={item} onClick={() => router.push('/account/sign-in')}><UserRound size={17}/> Sign in</Menu.Item><Menu.Item className={item} onClick={() => router.push('/account/create')}><ClipboardList size={17}/> Create account</Menu.Item></>}</Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
}
