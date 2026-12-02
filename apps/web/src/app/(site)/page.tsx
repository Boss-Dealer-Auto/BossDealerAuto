import Link from 'next/link';
import { ArrowRight, CarFront, ClipboardList, Globe2, Search, ShieldCheck } from 'lucide-react';
import { HomeFeaturedVehicles, HomeHeroVehicle } from '@/components/vehicles/home-inventory';
import { PublicHomeSections } from '@/components/layout/public-home-sections';

const journeys = [
  { title: 'Buy a car', description: 'Explore the vehicles currently available in our showroom.', href: '/vehicles', Icon: CarFront, action: 'Explore cars' },
  { title: 'Sell your car', description: 'Share your vehicle details and follow your request in your account.', href: '/sell', Icon: ClipboardList, action: 'Start selling' },
  { title: 'Import a car', description: 'Tell us the model and budget you have in mind.', href: '/import', Icon: Globe2, action: 'Explore imports' },
] as const;

export default function Home() {
  return <>
    <section className="overflow-hidden bg-[linear-gradient(135deg,#f9fbff_0%,#eef3ff_100%)]">
      <div className="mx-auto max-w-[1320px] px-4 pb-12 pt-10 sm:px-5 lg:px-6 lg:pb-20 lg:pt-16">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,.9fr)] lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-[.14em] text-brand-blue"><ShieldCheck size={16} /> Boss Dealer Autos · Drive Assured</p>
            <h1 className="mt-6 max-w-[700px] text-[clamp(2.5rem,5vw,4.5rem)] font-extrabold leading-[1.08] tracking-tight text-brand-navy">Find the right car. <span className="text-brand-blue">Make your next move with confidence.</span></h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-site-muted">Browse our available cars, sell your vehicle, or tell us what you want to import. Your requests stay together in your customer account.</p>
            <div className="mt-7 flex flex-wrap gap-3"><Link href="/vehicles" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-blue px-6 text-sm font-bold text-white hover:bg-brand-navy">Browse available cars <ArrowRight size={17}/></Link><Link href="/sell" className="inline-flex min-h-12 items-center rounded-xl border border-site-line bg-white px-6 text-sm font-bold text-brand-navy hover:border-brand-blue">Sell your car</Link></div>
          </div>
          <HomeHeroVehicle />
        </div>
        <form action="/vehicles" method="get" role="search" className="mt-9 flex flex-col gap-3 rounded-2xl border border-site-line bg-white p-4 shadow-[0_14px_38px_rgba(2,31,78,.09)] sm:flex-row sm:items-end sm:p-5 lg:mt-12">
          <label className="min-w-0 flex-1 text-xs font-bold text-brand-navy">Search available cars<input name="search" maxLength={100} placeholder="Search by make or model, e.g. Toyota Camry" className="mt-2 h-12 w-full rounded-xl border border-site-line px-4 text-sm font-normal outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20" /></label>
          <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-blue px-7 text-sm font-bold text-white hover:bg-brand-navy"><Search size={18}/> Search cars</button>
        </form>
        <p className="mt-3 text-xs text-site-muted">Looking for something specific? <Link href="/vehicles" className="font-bold text-brand-blue underline-offset-2 hover:underline">Browse and filter all vehicles</Link></p>
      </div>
    </section>
    <section className="bg-white py-14 sm:py-20" aria-labelledby="ways-to-start"><div className="mx-auto max-w-[1320px] px-4 sm:px-5 lg:px-6"><div className="mb-7"><p className="text-[11px] font-bold uppercase tracking-[.16em] text-brand-blue">Choose your next step</p><h2 id="ways-to-start" className="mt-2 text-3xl font-extrabold text-brand-navy sm:text-4xl">Everything starts here</h2></div><div className="grid gap-4 md:grid-cols-3">{journeys.map(({ title, description, href, Icon, action }) => <Link key={href} href={href} className="group flex flex-col rounded-2xl border border-site-line bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-brand-blue"><span className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-brand-blue"><Icon size={24}/></span><strong className="mt-5 text-xl text-brand-navy">{title}</strong><span className="mt-2 flex-1 text-sm leading-6 text-site-muted">{description}</span><span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-brand-blue">{action}<ArrowRight size={16} className="transition-transform group-hover:translate-x-1"/></span></Link>)}</div></div></section>
    <section className="bg-site-canvas py-14 sm:py-20" aria-labelledby="available-cars"><div className="mx-auto max-w-[1320px] px-4 sm:px-5 lg:px-6"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.15em] text-brand-blue">From our showroom</p><h2 id="available-cars" className="mt-2 text-3xl font-extrabold text-brand-navy sm:text-4xl">Available vehicles</h2><p className="mt-2 text-sm text-site-muted">Explore current listings with photos, details and pricing.</p></div><Link href="/vehicles" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brand-blue hover:underline">View all vehicles <ArrowRight size={17}/></Link></div><HomeFeaturedVehicles /></div></section>
    <PublicHomeSections />
    <section className="bg-white py-14 sm:py-20"><div className="mx-auto max-w-[1320px] px-4 sm:px-5 lg:px-6"><div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-brand-navy px-6 py-10 text-white sm:px-10"><div><p className="text-xs font-bold uppercase tracking-widest text-brand-yellow">Need a particular car?</p><h2 className="mt-3 text-2xl font-bold sm:text-3xl">Tell us what you are looking for.</h2><p className="mt-3 max-w-lg text-sm leading-6 text-blue-100">Share your preferred vehicle and budget with our import team.</p></div><Link href="/import" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-yellow px-6 text-sm font-bold text-brand-navy hover:bg-yellow-300">Start an import request <ArrowRight size={17}/></Link></div></div></section>
  </>;
}
