'use client';

import { customerHeaders, customerRequest, customerToken } from '@/lib/customer-account';



import { useEffect, useRef, useState, type FormEvent } from 'react';

import Image from 'next/image';

import Link from 'next/link';

import { useParams } from 'next/navigation';

import { ArrowLeft, ArrowRight, Camera, ChevronLeft, ChevronRight, Gauge, MapPin, MessageCircle, Share2, Video, X } from 'lucide-react';

import { PublicVehicleCard } from './public-vehicle-card';

import { formatPublicPrice, publicRequest, whatsappVehicleUrl, type PublicContact, type PublicVehicle } from '@/lib/public-site';



type LeadResult = { id: string; reference?: string };

export function PublicVehicleDetail() {

  const { slug } = useParams<{ slug: string }>();

  const [vehicle, setVehicle] = useState<PublicVehicle | null>(null);

  const [contactPhone, setContactPhone] = useState<string | null>(null);

  const [similar, setSimilar] = useState<PublicVehicle[]>([]);
  const [similarLoading, setSimilarLoading] = useState(true);
  const [similarError, setSimilarError] = useState(false);

  const [shareMessage, setShareMessage] = useState('');

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [revision, setRevision] = useState(0);

  const [imageIndex, setImageIndex] = useState(0);

  const [enquiring, setEnquiring] = useState(false);

  const [sending, setSending] = useState(false);

  const [sent, setSent] = useState(false);

  const [sendError, setSendError] = useState('');

  const [form, setForm] = useState({ fullName: '', phone: '', email: '', message: '' });

  useEffect(() => {
    if (!customerToken()) return;
    let active = true;
    void customerRequest<{ fullName: string | null; phone: string | null; email: string }>('me').then(account => {
      if (active) setForm(current => ({ ...current, fullName: current.fullName || account.fullName || '', phone: current.phone || account.phone || '', email: current.email || account.email }));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const dialogRef = useRef<HTMLDivElement>(null);

  const enquiryTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {

    let active = true;

    const timer = setTimeout(() => { setLoading(true); setError(''); void publicRequest<PublicVehicle>(`vehicles/${encodeURIComponent(slug)}`).then(result => { if (active) { setVehicle(result); setImageIndex(0); } }).catch(cause => { if (active) { setVehicle(null); setError(cause instanceof Error ? cause.message : 'Could not load this vehicle.'); } }).finally(() => { if (active) setLoading(false); }); }, 0);

    return () => { active = false; clearTimeout(timer); };

  }, [slug, revision]);

  useEffect(() => {

    let active = true;

    void publicRequest<PublicContact>('contact').then(result => { if (active) setContactPhone(result.contactPhone); }).catch(() => {});

    return () => { active = false; };

  }, []);

  useEffect(() => {
    if (!vehicle) return;
    let active = true;
    const timer = window.setTimeout(() => { setSimilarLoading(true); setSimilar([]); setSimilarError(false); }, 0);
    void publicRequest<PublicVehicle[]>(`vehicles/${encodeURIComponent(vehicle.slug)}/similar`).then(result => {
      if (active) setSimilar(result);
    }).catch(() => { if (active) { setSimilar([]); setSimilarError(true); } }).finally(() => { if (active) setSimilarLoading(false); });
    return () => { active = false; window.clearTimeout(timer); };
  }, [vehicle]);
  async function shareVehicle() {

    try {

      if (navigator.share) await navigator.share({ title: `${vehicle?.year} ${vehicle?.make} ${vehicle?.model}`, url: window.location.href });

      else { await navigator.clipboard.writeText(window.location.href); setShareMessage('Link copied'); window.setTimeout(() => setShareMessage(''), 3000); }

    } catch { /* The user can cancel sharing. */ }

  }

  useEffect(() => {

    if (!enquiring) return;

    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const trigger = enquiryTriggerRef.current;

    const timer = window.setTimeout(() => dialogRef.current?.querySelector<HTMLElement>('input, button')?.focus(), 0);

    function keys(event: KeyboardEvent) {

      if (event.key === 'Escape' && !sending) setEnquiring(false);

      if (event.key !== 'Tab') return;

      const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled])') ?? [])];

      if (!focusable.length) return;

      const first = focusable[0], last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }

      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }

    }

    document.addEventListener('keydown', keys);

    return () => { window.clearTimeout(timer); document.removeEventListener('keydown', keys); document.body.style.overflow = previousOverflow; (previous ?? trigger)?.focus(); };

  }, [enquiring, sending]);

  async function submit(event: FormEvent<HTMLFormElement>) {

    event.preventDefault(); if (!vehicle || sending) return;

    if (!form.fullName.trim() || !form.phone.trim()) { setSendError('Enter your name and phone number.'); return; }
    setSending(true); setSendError('');

    try { await publicRequest<LeadResult>('leads', { method: 'POST', headers: customerHeaders(), body: JSON.stringify({ vehicleId: vehicle.id, fullName: form.fullName.trim(), phone: form.phone.trim(), ...(form.email.trim() ? { email: form.email.trim() } : {}), ...(form.message.trim() ? { message: form.message.trim() } : {}) }) }); setSent(true); }

    catch (cause) { setSendError(cause instanceof Error ? cause.message : 'Could not send your enquiry. Please try again.'); }

    finally { setSending(false); }

  }

  if (loading) return <div role="status" className="mx-auto max-w-[1320px] px-4 py-24 text-sm text-site-muted">Loading vehicleâ€¦</div>;

  if (error || !vehicle) return <div className="mx-auto max-w-[1320px] px-4 py-24 text-center"><h1 className="text-2xl font-bold text-brand-navy">Vehicle unavailable</h1><p className="mt-3 text-site-muted">{error || 'This vehicle is no longer listed.'}</p><div className="mt-6 flex justify-center gap-4"><Link href="/vehicles" className="inline-flex min-h-11 items-center rounded-lg bg-brand-blue px-5 text-sm font-semibold text-white">Browse vehicles</Link><button type="button" onClick={() => setRevision(value => value + 1)} className="rounded-lg border border-site-line px-5 text-sm font-semibold text-brand-navy">Retry</button></div></div>;

  const title = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.trim ? ` ${vehicle.trim}` : ''}`;

  const currentImage = vehicle.images[imageIndex];

  const specs = [['Mileage', vehicle.mileage == null ? null : `${vehicle.mileage.toLocaleString()} km`], ['Condition', vehicle.condition], ['Transmission', vehicle.transmission], ['Fuel type', vehicle.fuelType], ['Engine', vehicle.engine], ['Colour', vehicle.colour], ['Location', vehicle.location], ['Year', String(vehicle.year)]];

  const whatsapp = whatsappVehicleUrl(contactPhone, vehicle);

  return <>

    <div className="bg-site-canvas pb-20 text-brand-navy">

      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-5 lg:px-6">

        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-site-muted"><Link href="/" className="hover:text-brand-blue">Home</Link><span>/</span><Link href="/vehicles" className="hover:text-brand-blue">Buy a car</Link><span>/</span><span className="font-semibold text-brand-navy">{title}</span></nav>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-site-line pb-4"><Link href="/vehicles" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-blue"><ArrowLeft size={16} />Back to catalogue</Link><button type="button" onClick={() => void shareVehicle()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-site-line bg-white px-4 text-sm font-semibold text-brand-navy"><Share2 size={16} />{shareMessage || 'Share vehicle'}</button></div>

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_330px]">

          <div className="min-w-0 space-y-6">

            <div><span className="inline-flex rounded-full bg-[#e7edff] px-3 py-1 text-xs font-bold text-brand-blue">Available · Published inventory</span><h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1><div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-site-muted">{vehicle.location && <span className="inline-flex items-center gap-1"><MapPin size={16} />{vehicle.location}</span>}{vehicle.mileage != null && <span className="inline-flex items-center gap-1"><Gauge size={16} />{vehicle.mileage.toLocaleString()} km</span>}{vehicle.condition && <span>{vehicle.condition}</span>}</div><p className="mt-4 text-3xl font-extrabold text-brand-blue lg:hidden">{formatPublicPrice(vehicle.price, vehicle.currency)}</p></div>

            <section aria-label="Vehicle photos" className="rounded-2xl border border-site-line bg-white p-3 shadow-sm"><div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-site-muted">{currentImage ? <Image src={currentImage.url} alt={`${title}, photo ${imageIndex + 1} of ${vehicle.images.length}`} fill unoptimized priority sizes="(max-width: 1024px) 100vw, 850px" className="object-contain" /> : <span>No photo available</span>}{vehicle.images.length > 1 && <><button type="button" onClick={() => setImageIndex(index => (index - 1 + vehicle.images.length) % vehicle.images.length)} aria-label="Previous vehicle photo" className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-brand-navy shadow-md"><ChevronLeft size={22} /></button><button type="button" onClick={() => setImageIndex(index => (index + 1) % vehicle.images.length)} aria-label="Next vehicle photo" className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-brand-navy shadow-md"><ChevronRight size={22} /></button><span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-brand-navy/85 px-3 py-1.5 text-xs text-white"><Camera size={14} />{imageIndex + 1} / {vehicle.images.length}</span></>}</div>{vehicle.images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{vehicle.images.map((image, index) => <button key={image.id} type="button" onClick={() => setImageIndex(index)} aria-label={`Show photo ${index + 1}`} aria-pressed={index === imageIndex} className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${index === imageIndex ? 'border-brand-blue' : 'border-transparent'}`}><Image src={image.url} alt="" fill unoptimized sizes="96px" className="object-cover" /></button>)}</div>}</section>

            <section className="rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Vehicle specifications</h2><span className="text-xs font-semibold text-brand-blue">{specs.filter(([, value]) => value).length} details</span></div><dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{specs.filter(([, value]) => value).map(([name, value]) => <div key={name} className="min-w-0 rounded-lg bg-site-canvas p-3 sm:p-4"><dt className="text-[11px] font-medium uppercase tracking-wide text-site-muted">{name}</dt><dd className="mt-2 break-words text-sm font-bold text-brand-navy">{value}</dd></div>)}</dl></section>

            {vehicle.description && <section className="rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-6"><h2 className="text-xl font-bold">Overview</h2><p className="mt-4 whitespace-pre-line text-sm leading-7 text-site-muted">{vehicle.description}</p></section>}

            {((vehicle.featureGroups && Object.values(vehicle.featureGroups).some(items => Array.isArray(items) && items.length > 0)) || (Array.isArray(vehicle.features) && vehicle.features.length > 0)) && <section className="rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-6"><h2 className="text-xl font-bold">Equipment & features</h2><p className="mt-1 text-sm text-site-muted">Features recorded for this vehicle</p><div className="mt-5 grid gap-4 sm:grid-cols-2">{([['performance', 'Performance & handling'], ['comfort', 'Luxury & cabin comfort'], ['safety', 'Technology & safety'], ['climate', 'Road & climate suitability']] as const).map(([key, label]) => (vehicle.featureGroups?.[key]?.length ?? 0) > 0 && <div key={key} className="rounded-xl bg-site-canvas p-4"><h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue">{label}</h3><ul className="mt-3 flex flex-wrap gap-2">{vehicle.featureGroups?.[key]?.map((feature, index) => <li key={`${feature}-${index}`} className="rounded-md bg-white px-3 py-2 text-xs font-medium text-brand-navy">{feature}</li>)}</ul></div>)}{Array.isArray(vehicle.features) && vehicle.features.length > 0 && <div className="rounded-xl bg-site-canvas p-4"><h3 className="text-xs font-bold uppercase tracking-wide text-brand-blue">Other listed features</h3><ul className="mt-3 flex flex-wrap gap-2">{vehicle.features.map((feature, index) => <li key={`${feature}-${index}`} className="rounded-md bg-white px-3 py-2 text-xs font-medium text-brand-navy">{feature}</li>)}</ul></div>}</div></section>}
            {vehicle.videoUrl && <section className="rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-6"><h2 className="flex items-center gap-2 text-xl font-bold"><Video size={20} className="text-brand-blue" />Video walkthrough</h2><p className="mt-1 text-sm text-site-muted">See and hear this vehicle before enquiring.</p><video controls preload="metadata" playsInline src={vehicle.videoUrl} className="mt-5 aspect-video w-full rounded-lg bg-black" aria-label={`Walkthrough of ${title}`}><a href={vehicle.videoUrl} target="_blank" rel="noopener noreferrer">Open vehicle video</a></video></section>}

            {vehicle.location && <section className="rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-6"><h2 className="text-xl font-bold">Vehicle location</h2><p className="mt-2 flex items-center gap-2 text-sm text-site-muted"><MapPin size={17} className="text-brand-blue" />{vehicle.location}</p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(vehicle.location)}`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-site-line px-4 text-sm font-semibold text-brand-blue">Explore the area <ArrowRight size={15} /></a><p className="mt-2 text-xs text-site-muted">Ask the team for the exact viewing address.</p></section>}

          </div>

          <aside className="rounded-2xl border border-site-line bg-white p-5 shadow-sm lg:sticky lg:top-5"><p className="text-xs font-semibold uppercase tracking-wider text-site-muted">Asking price</p><p className="mt-2 text-3xl font-extrabold text-brand-blue">{formatPublicPrice(vehicle.price, vehicle.currency)}</p><div className="mt-5 border-t border-site-line pt-5"><p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Direct enquiry</p><h2 className="mt-2 text-xl font-bold">Ask about this vehicle</h2><p className="mt-2 text-sm leading-6 text-site-muted">Speak with the team about availability, viewing and next steps.</p><button ref={enquiryTriggerRef} type="button" onClick={() => { setSent(false); setSendError(''); setEnquiring(true); }} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-blue px-5 text-sm font-bold text-white hover:bg-brand-navy">Enquire about this vehicle <ArrowRight size={17} /></button>{whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#19c660] px-5 text-sm font-bold text-white hover:bg-[#139f4c]"><MessageCircle size={18} />Chat on WhatsApp</a>}<p className="mt-4 text-xs leading-5 text-site-muted">An enquiry does not reserve the vehicle. WhatsApp opens a conversation with our business contact number.</p></div></aside>

        </div>

        <section className="mt-12"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-brand-blue">Explore more</p><h2 className="mt-2 text-2xl font-bold">Similar vehicles in inventory</h2><p className="mt-1 text-sm text-site-muted">Other available vehicles you might like.</p></div><Link href="/vehicles" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-blue">View all vehicles <ArrowRight size={16} /></Link></div>{similarLoading ? <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading similar vehicles">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-72 animate-pulse rounded-xl bg-white" />)}</div> : similarError ? <div role="status" className="mt-5 rounded-2xl border border-site-line bg-white p-8 text-sm text-site-muted">Similar vehicles could not be loaded. <Link href="/vehicles" className="font-semibold text-brand-blue underline">Browse inventory</Link>.</div> : similar.length > 0 ? <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{similar.map(item => <PublicVehicleCard key={item.id} vehicle={item} contactPhone={contactPhone} />)}</div> : <div className="mt-5 rounded-2xl border border-site-line bg-white p-8 text-sm text-site-muted">No other published vehicles are available right now. <Link href="/vehicles" className="font-semibold text-brand-blue underline">Browse all vehicles</Link>.</div>}</section>

      </div>

    </div>

    <div className="sticky bottom-0 z-20 flex gap-2 border-t border-site-line bg-white/95 p-3 shadow-[0_-6px_25px_rgba(0,0,0,.08)] backdrop-blur lg:hidden"><button type="button" onClick={() => { setSent(false); setSendError(''); setEnquiring(true); }} className="min-h-11 flex-1 rounded-lg bg-brand-blue px-3 text-sm font-bold text-white">Enquire</button>{whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#19c660] px-3 text-sm font-bold text-white"><MessageCircle size={17} />WhatsApp</a>}</div>
    {enquiring && <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/65 p-4" onMouseDown={event => { if (event.target === event.currentTarget && !sending) setEnquiring(false); }}><div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="vehicle-enquiry-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl sm:p-8"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Vehicle enquiry</p><h2 id="vehicle-enquiry-title" className="mt-2 text-xl font-bold text-brand-navy">{sent ? 'Enquiry received' : `Ask about ${title}`}</h2></div><button type="button" aria-label="Close enquiry" disabled={sending} onClick={() => setEnquiring(false)} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-site-muted hover:bg-site-canvas"><X size={20} /></button></div>{sent ? <div role="status" className="mt-6"><p className="text-sm leading-6 text-site-muted">Your enquiry has been sent. Our team can contact you using the details you provided. If you have a customer account, you can follow this enquiry there.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/account" className="inline-flex min-h-11 items-center rounded-lg bg-brand-blue px-6 text-sm font-semibold text-white">View my account</Link><button type="button" onClick={() => setEnquiring(false)} className="min-h-11 rounded-lg border border-site-line px-6 text-sm font-semibold text-brand-navy">Close</button></div></div> : <form onSubmit={event => void submit(event)} className="mt-6 space-y-4">{([['fullName', 'Full name', 'text', true], ['phone', 'Phone number', 'tel', true], ['email', 'Email (optional)', 'email', false]] as const).map(([key, title, type, required]) => <label key={key} className="block text-sm font-semibold text-brand-navy">{title}<input required={required} type={type} maxLength={key === 'email' ? 200 : 160} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} className="mt-2 h-11 w-full rounded-lg border border-site-line px-3 text-sm font-normal outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20" /></label>)}<label className="block text-sm font-semibold text-brand-navy">Message (optional)<textarea value={form.message} maxLength={2000} onChange={event => setForm(current => ({ ...current, message: event.target.value }))} rows={3} className="mt-2 w-full rounded-lg border border-site-line p-3 text-sm font-normal outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20" placeholder="What would you like to know?" /></label>{sendError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{sendError}</p>}<button type="submit" disabled={sending} className="min-h-12 w-full rounded-lg bg-brand-blue px-6 text-sm font-bold text-white disabled:opacity-60">{sending ? 'Sendingâ€¦' : 'Send enquiry'}</button></form>}</div></div>}

  </>;

}


