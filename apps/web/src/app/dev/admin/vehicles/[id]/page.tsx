"use client";
import Link from 'next/link';
import Image from 'next/image';
import { use, useCallback, useEffect, useState, type FormEvent } from 'react';
import { AdminShell } from '@/components/layout/admin-shell';
import { inventoryRequest, type Vehicle, type VehicleStatus } from '@/lib/inventory';

const statuses: VehicleStatus[] = ['DRAFT', 'AVAILABLE', 'RESERVED', 'SOLD', 'ARCHIVED'];
export default function VehicleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params); const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [status, setStatus] = useState<VehicleStatus>('DRAFT'); const [published, setPublished] = useState(false);
  const [url, setUrl] = useState(''); const [publicId, setPublicId] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const record = await inventoryRequest<Vehicle>(`/${id}`); setVehicle(record); setStatus(record.status); setPublished(record.isPublished); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load vehicle.'); }
  }, [id]);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);
  async function action(task: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setNotice('');
    try { await task(); await load(); setNotice(success); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Request failed.'); }
    finally { setBusy(false); }
  }
  function addImage(event: FormEvent) {
    event.preventDefault();
    void action(() => inventoryRequest(`/${id}/images`, { method: 'POST', body: JSON.stringify({ url: url.trim(), cloudinaryPublicId: publicId.trim() }) }), 'Image added.');
    setUrl(''); setPublicId('');
  }
  return <AdminShell active="Vehicles"><div className="space-y-6"><Link className="text-sm font-semibold text-brand-blue" href="/dev/admin/vehicles">← Back to vehicles</Link>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error} <button onClick={() => void load()} className="underline">Retry</button></p>}
    {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
    {!vehicle ? <p className="text-sm">Loading vehicle…</p> : <><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Inventory / Vehicle details</p><h1 className="text-3xl font-extrabold text-brand-navy">{vehicle.year} {vehicle.make} {vehicle.model}</h1><p className="mt-1 text-sm text-slate-500">{vehicle.slug}</p></div><Link className="rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white" href={`/dev/admin/vehicles/${id}/edit`}>Edit details</Link></div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]"><div className="space-y-5"><section className="rounded-xl border bg-white p-6"><h2 className="text-lg font-bold">Images</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{vehicle.images.map((image, index) => <div key={image.id} className="rounded-lg border p-2"><Image src={image.url} alt={`${vehicle.make} ${vehicle.model} photo ${index + 1}`} width={600} height={338} unoptimized className="aspect-video w-full rounded object-cover" /><div className="mt-2 flex justify-between gap-2 text-xs"><span>{index === 0 ? 'Cover image' : `Image ${index + 1}`}</span><div className="flex gap-2">{index > 0 && <button disabled={busy} className="text-brand-blue" onClick={() => { const ids = vehicle.images.map(item => item.id); [ids[index - 1], ids[index]] = [ids[index]!, ids[index - 1]!]; void action(() => inventoryRequest(`/${id}/images/order`, { method: 'PATCH', body: JSON.stringify({ imageIds: ids }) }), 'Image order updated.'); }}>Move up</button>}<button disabled={busy} className="text-red-700" onClick={() => { if (window.confirm('Remove this image?')) void action(() => inventoryRequest(`/${id}/images/${image.id}`, { method: 'DELETE' }), 'Image removed.'); }}>Remove</button></div></div></div>)}</div>{!vehicle.images.length && <p className="mt-3 text-sm text-slate-500">No images yet.</p>}<form onSubmit={addImage} className="mt-5 space-y-2 border-t pt-4"><h3 className="font-semibold">Add hosted image</h3><input required type="url" placeholder="https://... image URL" value={url} onChange={event => setUrl(event.target.value)} className="w-full rounded-lg border p-2 text-sm" /><input required placeholder="Cloudinary public ID" value={publicId} onChange={event => setPublicId(event.target.value)} className="w-full rounded-lg border p-2 text-sm" /><button disabled={busy} className="rounded-lg bg-brand-blue px-4 py-2 text-sm text-white disabled:opacity-50">Add image</button></form></section>
    {[["Vehicle identification", [['Make', vehicle.make], ['Model', vehicle.model], ['Trim', vehicle.trim], ['Year', vehicle.year], ['VIN (internal)', vehicle.vin]]], ["Specifications", [['Mileage (km)', vehicle.mileage], ['Condition', vehicle.condition], ['Transmission', vehicle.transmission], ['Fuel type', vehicle.fuelType], ['Engine', vehicle.engine], ['Colour', vehicle.colour]]], ["Listing details", [['Price', `${vehicle.currency} ${Number(vehicle.price).toLocaleString()}`], ['Location', vehicle.location], ['Description', vehicle.description], ['Featured', vehicle.isFeatured ? 'Yes' : 'No']]]] .map(([title, rows]) => <section key={String(title)} className="rounded-xl border bg-white p-6"><h2 className="text-lg font-bold">{title}</h2><dl className="mt-4 grid gap-3 sm:grid-cols-2">{(rows as (string | number | null)[][]).map(([label, value]) => <div key={String(label)}><dt className="text-xs text-slate-500">{label}</dt><dd className="text-sm font-medium">{value ?? '—'}</dd></div>)}</dl></section>)}</div>
    <aside className="space-y-5"><section className="rounded-xl border bg-white p-6"><h2 className="text-lg font-bold">Publication</h2><p className="mt-2 text-sm text-slate-600">Only available vehicles with an image can be published.</p><label className="mt-4 block text-sm">Status<select value={status} onChange={event => { const next = event.target.value as VehicleStatus; setStatus(next); if (next !== 'AVAILABLE') setPublished(false); }} className="mt-1 w-full rounded-lg border p-2">{statuses.map(item => <option key={item}>{item}</option>)}</select></label><label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" disabled={status !== 'AVAILABLE' || !vehicle.images.length} checked={published} onChange={event => setPublished(event.target.checked)} /> Published publicly</label><button disabled={busy || status === vehicle.status && published === vehicle.isPublished} onClick={() => void action(() => inventoryRequest(`/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, isPublished: published }) }), 'Publication updated.')} className="mt-4 rounded-lg bg-brand-blue px-4 py-2 text-sm text-white disabled:opacity-50">Save status</button></section><section className="rounded-xl border bg-white p-6"><h2 className="text-lg font-bold">Record activity</h2><p className="mt-3 text-sm">Created: {new Date(vehicle.createdAt).toLocaleString()}</p><p className="mt-2 text-sm">Updated: {new Date(vehicle.updatedAt).toLocaleString()}</p></section></aside></div></>}
  </div></AdminShell>;
}
