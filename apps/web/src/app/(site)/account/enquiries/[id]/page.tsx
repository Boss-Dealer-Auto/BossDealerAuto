'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { customerRequest, customerToken } from '@/lib/customer-account';

type Enquiry = { id: string; status: string; message: string | null; createdAt: string; vehicle: { make: string; model: string; year: number; slug: string } | null; history: { status: string; createdAt: string }[] };
const labels: Record<string, string> = { NEW: 'Received', CONTACTED: 'Contacted', NEGOTIATING: 'In discussion', WON: 'Completed', LOST: 'Closed' };

export default function EnquiryDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<Enquiry | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!customerToken()) { router.replace(`/account/sign-in?next=${encodeURIComponent(`/account/enquiries/${id}`)}`); return; }
    let active = true;
    const timer = window.setTimeout(() => { setItem(null); setError(''); void customerRequest<Enquiry>(`enquiries/${encodeURIComponent(id)}`).then(value => { if (active) { setItem(value); setError(''); } }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load enquiry'); }); }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [id, router, retry]);
  return <div className="text-brand-navy"><Link href="/account/enquiries" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue"><ArrowLeft size={16}/> My enquiries</Link>
    {error ? <div role="alert" className="mt-6 rounded-2xl border border-site-line bg-white p-6"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-4 font-semibold text-brand-blue">Try again</button></div> : !item ? <p role="status" className="mt-6">Loading your enquiry...</p> : <>
      <div className="mt-7 flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Vehicle enquiry</p><h1 className="mt-2 text-3xl font-bold">{item.vehicle ? `${item.vehicle.year} ${item.vehicle.make} ${item.vehicle.model}` : 'Your vehicle enquiry'}</h1><p className="mt-2 text-sm text-site-muted">Sent {new Date(item.createdAt).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos' })}</p></div><span className="rounded-full bg-[#edf2ff] px-4 py-2 text-sm font-semibold text-brand-blue">{labels[item.status] ?? item.status}</span></div>
      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"><section className="rounded-2xl border border-site-line bg-white p-6"><h2 className="text-xl font-bold">Your enquiry</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-site-muted">{item.message || 'You asked our team about this vehicle.'}</p>{item.vehicle && <Link href={`/vehicles/${encodeURIComponent(item.vehicle.slug)}`} className="mt-6 inline-flex font-semibold text-brand-blue">View vehicle</Link>}</section><aside className="rounded-2xl border border-site-line bg-white p-6"><h2 className="text-lg font-bold">Progress</h2><ol className="mt-5 space-y-5">{[{ status: 'NEW', createdAt: item.createdAt }, ...item.history].filter((entry, index, all) => index === 0 || entry.status !== all[index - 1]?.status).map((entry, index) => <li key={`${entry.createdAt}-${index}`} className="flex gap-3"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-blue"/><div><p className="text-sm font-semibold">{labels[entry.status] ?? entry.status}</p><p className="mt-1 text-xs text-site-muted">{new Date(entry.createdAt).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos' })}</p></div></li>)}</ol><p className="mt-5 text-xs leading-5 text-site-muted">Our team will contact you directly when there is an update.</p></aside></div>
    </>}</div>;
}
