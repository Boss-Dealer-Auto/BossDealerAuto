'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CarFront } from 'lucide-react';
import { PublicVehicleCard } from './public-vehicle-card';
import { formatPublicPrice, publicRequest, type PublicContact, type PublicVehicleList } from '@/lib/public-site';

export function HomeHeroVehicle() {
  const [result, setResult] = useState<PublicVehicleList | null>(null);
  useEffect(() => { let active = true; void publicRequest<PublicVehicleList>('vehicles?pageSize=1&featured=true').then(data => { if (active) setResult(data); }).catch(() => {}); return () => { active = false; }; }, []);
  const vehicle = result?.items[0];
  return <div className="relative flex min-h-[320px] items-center justify-center overflow-hidden rounded-[28px] border border-white/20 bg-gradient-to-br from-[#d9e5f6] via-white to-[#aebfda] shadow-xl sm:min-h-[440px]">
    {vehicle?.images[0]?.url ? <><Image src={vehicle.images[0].url} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} fill unoptimized priority sizes="(max-width: 1024px) 100vw, 520px" className="object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-brand-navy/80 via-transparent to-transparent" /><Link href={`/vehicles/${encodeURIComponent(vehicle.slug)}`} className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 rounded-xl border border-white/30 bg-brand-navy/80 p-4 text-white backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-white"><span><span className="block text-xs text-blue-100">Featured vehicle</span><strong className="mt-1 block text-sm sm:text-base">{vehicle.year} {vehicle.make} {vehicle.model}</strong><span className="mt-1 block text-sm font-bold text-brand-yellow">{formatPublicPrice(vehicle.price, vehicle.currency)}</span></span><ArrowRight size={19} className="shrink-0" /></Link></> : <div className="flex max-w-xs flex-col items-center px-7 text-center"><div className="flex size-20 items-center justify-center rounded-2xl border border-white bg-white/70 text-brand-blue shadow-sm"><CarFront size={42} strokeWidth={1.5} /></div><strong className="mt-5 text-xl text-brand-navy">Find your next vehicle</strong><span className="mt-2 text-sm leading-6 text-site-muted">Real listings appear here when vehicles are published.</span></div>}
  </div>;
}

export function HomeFeaturedVehicles() {
  const [data, setData] = useState<PublicVehicleList | null>(null);
  const [contactPhone, setContactPhone] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { let active = true; void publicRequest<PublicVehicleList>('vehicles?pageSize=6').then(result => { if (active) setData(result); }).catch(() => { if (active) setError(true); }); return () => { active = false; }; }, []);
  useEffect(() => { let active = true; void publicRequest<PublicContact>('contact').then(result => { if (active) setContactPhone(result.contactPhone); }).catch(() => {}); return () => { active = false; }; }, []);
  if (error) return <p role="status" className="rounded-xl border border-site-line bg-white p-8 text-center text-sm text-site-muted">Vehicles could not be loaded right now. <Link href="/vehicles" className="font-semibold text-brand-blue underline">Try the catalogue</Link>.</p>;
  if (!data) return <div role="status" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-80 animate-pulse rounded-xl bg-white" />)}</div>;
  if (!data.items.length) return <p className="rounded-xl border border-site-line bg-white p-8 text-center text-sm text-site-muted">There are no published vehicles to show yet. Check back soon.</p>;
  return <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{data.items.map(vehicle => <PublicVehicleCard key={vehicle.id} vehicle={vehicle} contactPhone={contactPhone} />)}</div>;
}
