'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, Search, X } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { NotificationInbox } from '@/components/shared/notification-inbox';
import { CustomerAccountMenu } from '@/components/customer/customer-account-menu';

const links = [
  { label: 'Home', href: '/' },
  { label: 'Buy a car', href: '/vehicles' },
  { label: 'Sell your car', href: '/sell' },
  { label: 'Import a car', href: '/import' },
  { label: 'Blog', href: '/blog' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
] as const;

export function PublicShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => { setYear(new Date().getFullYear()); }, []);
  return <div className="flex min-h-screen flex-col bg-white text-site-ink">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">Skip to content</a>
    <header className="relative z-20 border-b border-site-line bg-white shadow-[0_1px_0_0_rgba(2,31,78,.03)]">
      <div className="mx-auto flex min-h-20 max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-5 lg:px-6">
        <Link href="/" aria-label="Boss Dealer Autos home" onClick={() => setOpen(false)} className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue"><BrandLogo compact /></Link>
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main navigation">{links.map(link => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-blue xl:px-2.5 xl:text-[13px] ${path === link.href ? 'bg-blue-50 text-brand-blue' : 'text-brand-navy hover:bg-site-canvas hover:text-brand-blue'}`}>{link.label}</Link>)}</nav>
        <div className="flex items-center gap-2">
          {!path.startsWith("/account") && <Link href="/vehicles" aria-label="Search cars" className="inline-flex size-11 items-center justify-center rounded-lg border border-site-line text-brand-navy hover:text-brand-blue lg:hidden"><Search size={19}/></Link>}
          {path.startsWith("/account") && <NotificationInbox compact />}
          <CustomerAccountMenu />
          <Link href="/vehicles" className="hidden min-h-11 items-center gap-2 rounded-lg bg-brand-blue px-4 text-sm font-bold text-white hover:bg-brand-navy xl:inline-flex">Browse cars <ArrowRight size={17}/></Link>
          <button type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="public-mobile-navigation" className="inline-flex size-11 items-center justify-center rounded-lg border border-site-line text-brand-navy lg:hidden" onClick={() => setOpen(value => !value)}>{open ? <X size={22}/> : <Menu size={22}/>}</button>
        </div>
      </div>
      {open && <nav id="public-mobile-navigation" aria-label="Mobile navigation" className="absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-site-line bg-white px-4 pb-5 shadow-lg lg:hidden"><div className="mx-auto grid max-w-[1320px] gap-1"><Link href="/account" onClick={() => setOpen(false)} className="rounded-lg px-4 py-3 text-sm font-semibold text-brand-blue">My account</Link>{links.map(link => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} onClick={() => setOpen(false)} className={`rounded-lg px-4 py-3 text-sm font-semibold ${path === link.href ? 'bg-blue-50 text-brand-blue' : 'text-site-ink hover:bg-site-canvas'}`}>{link.label}</Link>)}</div></nav>}
    </header>
    <main key={path} id="main-content" className="flex-1">{children}</main>
    <footer className="bg-brand-navy text-white">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-14 sm:grid-cols-2 sm:px-5 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-8 lg:px-6">
        <div><div className="inline-flex rounded-lg bg-white p-2"><BrandLogo compact /></div><p className="mt-5 max-w-xs text-sm leading-7 text-blue-100">Find a car, sell your vehicle and explore imports with the Boss Dealer team.</p><Link href="/contact" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brand-yellow hover:underline">Talk to our team <ArrowRight size={16}/></Link></div>
        <nav aria-label="Explore" className="flex flex-col items-start gap-3 text-sm"><h2 className="mb-2 font-bold text-white">Explore</h2><Link href="/vehicles" className="text-blue-100 hover:text-white">Buy a car</Link><Link href="/sell" className="text-blue-100 hover:text-white">Sell your car</Link><Link href="/import" className="text-blue-100 hover:text-white">Import a car</Link><Link href="/blog" className="text-blue-100 hover:text-white">Blog</Link></nav>
        <nav aria-label="Your account" className="flex flex-col items-start gap-3 text-sm"><h2 className="mb-2 font-bold text-white">Your account</h2><Link href="/account" className="text-blue-100 hover:text-white">Account overview</Link><Link href="/account#selling" className="text-blue-100 hover:text-white">Selling requests</Link><Link href="/account#imports" className="text-blue-100 hover:text-white">Import requests</Link><Link href="/account/settings" className="text-blue-100 hover:text-white">Profile & settings</Link></nav>
        <nav aria-label="About and help" className="flex flex-col items-start gap-3 text-sm"><h2 className="mb-2 font-bold text-white">About & help</h2><Link href="/about" className="text-blue-100 hover:text-white">About us</Link><Link href="/contact" className="text-blue-100 hover:text-white">Contact us</Link><Link href="/vehicles" className="text-blue-100 hover:text-white">Browse showroom</Link></nav>
      </div>
      <div className="border-t border-white/15"><div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-blue-100 sm:px-5 lg:px-6"><span>© {year} Boss Dealer Autos. All rights reserved.</span><span>Drive Assured</span></div></div>
    </footer>
  </div>;
}
