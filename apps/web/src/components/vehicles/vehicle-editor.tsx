"use client";
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { inventoryRequest, type Vehicle } from '@/lib/inventory';

type Field = 'make' | 'model' | 'trim' | 'year' | 'vin' | 'mileage' | 'condition' | 'transmission' | 'fuelType' | 'engine' | 'colour' | 'price' | 'location' | 'description';
const initial: Record<Field, string> = { make: '', model: '', trim: '', year: '', vin: '', mileage: '', condition: '', transmission: '', fuelType: '', engine: '', colour: '', price: '', location: '', description: '' };
const required: Field[] = ['make', 'model', 'year', 'price'];
const sections: { title: string; fields: { key: Field; label: string; options?: string[] }[] }[] = [
  { title: 'Vehicle identification', fields: [{ key: 'make', label: 'Make' }, { key: 'model', label: 'Model' }, { key: 'trim', label: 'Trim' }, { key: 'year', label: 'Year' }, { key: 'vin', label: 'VIN / chassis (internal)' }] },
  { title: 'Specifications', fields: [{ key: 'mileage', label: 'Mileage (km)' }, { key: 'condition', label: 'Condition', options: ['New', 'Foreign used', 'Locally used'] }, { key: 'transmission', label: 'Transmission', options: ['Automatic', 'Manual'] }, { key: 'fuelType', label: 'Fuel type', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] }, { key: 'engine', label: 'Engine' }, { key: 'colour', label: 'Colour' }] },
  { title: 'Listing details', fields: [{ key: 'price', label: 'Price (₦)' }, { key: 'location', label: 'Location' }, { key: 'description', label: 'Description' }] },
];

export function VehicleEditor({ mode = 'create', id }: { mode?: 'create' | 'edit'; id?: string }) {
  const router = useRouter(); const [draft, setDraft] = useState(initial); const [featured, setFeatured] = useState(false);
  const [loading, setLoading] = useState(mode === 'edit'); const [saving, setSaving] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => {
    if (!id) return;
    inventoryRequest<Vehicle>(`/${id}`).then(vehicle => {
      setDraft(Object.fromEntries(Object.keys(initial).map(key => [key, vehicle[key as Field] == null ? '' : String(vehicle[key as Field])])) as Record<Field, string>);
      setFeatured(vehicle.isFeatured);
    }).catch(error => setMessage(error instanceof Error ? error.message : 'Could not load vehicle.')).finally(() => setLoading(false));
  }, [id]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage('');
    if (required.some(key => !draft[key].trim())) { setMessage('Make, model, year and price are required.'); return; }
    const year = Number(draft.year);
    if (!Number.isInteger(year) || year < 1886 || year > new Date().getFullYear() + 1) { setMessage('Enter a valid year.'); return; }
    if (!/^\d{1,13}(\.\d{1,2})?$/.test(draft.price)) { setMessage('Enter a valid nonnegative price with at most two decimal places.'); return; }
    if (draft.mileage && (!Number.isInteger(Number(draft.mileage)) || Number(draft.mileage) < 0)) { setMessage('Mileage must be a nonnegative whole number.'); return; }
    const body: Record<string, string | number | boolean | null> = { year, price: draft.price, isFeatured: featured };
    for (const key of Object.keys(initial) as Field[]) {
      if (key === 'year' || key === 'price') continue;
      if (key === 'mileage') body[key] = draft[key] ? Number(draft[key]) : null;
      else if (required.includes(key)) body[key] = draft[key].trim();
      else body[key] = draft[key].trim() || null;
    }
    setSaving(true);
    try {
      const vehicle = await inventoryRequest<Vehicle>(mode === 'edit' ? `/${id}` : '', { method: mode === 'edit' ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      router.push(`/dev/admin/vehicles/${vehicle.id}`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save vehicle.'); }
    finally { setSaving(false); }
  }
  return <form onSubmit={save} noValidate className="space-y-6">
    <div className="rounded-lg bg-[#e8ecff] px-4 py-3 text-xs text-brand-navy"><strong>Inventory</strong> — save details here, then add hosted photos and publish from the vehicle detail page.</div>
    <Link href="/dev/admin/vehicles" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue hover:underline"><ArrowLeft size={16} /> Back to vehicles</Link>
    <div><p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">Inventory / {mode === 'edit' ? 'Edit listing' : 'New listing'}</p><h1 className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">{mode === 'edit' ? 'Edit vehicle' : 'Add a vehicle'}</h1><p className="mt-2 text-sm text-slate-600">{mode === 'edit' ? 'Review and update listing details.' : 'Prepare a listing before it becomes visible to buyers.'}</p></div>
    {loading && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm">Loading vehicle…</p>}
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]"><div className="space-y-5">{sections.map((section, index) => <section key={section.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3"><span className="rounded-md bg-[#e8ecff] px-2 py-1 text-xs font-bold text-brand-blue">0{index + 1}</span><h2 className="text-lg font-bold text-brand-navy">{section.title}</h2></div><div className="grid gap-4 sm:grid-cols-2">{section.fields.map(field => <div key={field.key} className={field.key === 'description' ? 'sm:col-span-2' : ''}><Label htmlFor={`vehicle-${field.key}`} className="mb-2">{field.label}{required.includes(field.key) && <span className="text-red-600"> *</span>}</Label>{field.key === 'description' ? <textarea id={`vehicle-${field.key}`} value={draft[field.key]} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} rows={5} className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus-visible:outline-2 focus-visible:outline-brand-blue" /> : field.options ? <select id={`vehicle-${field.key}`} value={draft[field.key]} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand-blue"><option value="">Select {field.label.toLowerCase()}</option>{field.options.map(option => <option key={option}>{option}</option>)}</select> : <Input id={`vehicle-${field.key}`} className="h-11" type={['year', 'mileage', 'price'].includes(field.key) ? 'number' : 'text'} min={field.key === 'year' ? 1886 : 0} step={field.key === 'price' ? '.01' : '1'} value={draft[field.key]} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />}</div>)}</div></section>)}</div>
      <div className="space-y-5"><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-bold text-brand-navy">Vehicle photos</h2><p className="mb-4 mt-1 text-sm text-slate-500">Save the vehicle, then add hosted image URLs from its detail page. File upload is not yet available from the API.</p></section><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-bold text-brand-navy">Publishing</h2><p className="mt-2 text-sm text-slate-600">New listings begin as drafts. Publication requires an available vehicle with at least one image.</p><label className="mt-4 flex items-center gap-2 text-sm text-brand-navy"><input type="checkbox" checked={featured} onChange={event => setFeatured(event.target.checked)} /> Feature on public site after publication</label><div className="mt-5 flex items-start gap-2 rounded-lg bg-[#e8ecff] p-3 text-xs text-brand-navy"><Info size={16} className="shrink-0" /> Saving details does not publish the vehicle.</div></section></div></div>
    {message && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>}
    <div className="flex justify-end border-t border-slate-200 pt-5"><button type="submit" disabled={loading || saving} className="min-h-11 rounded-lg bg-brand-blue px-5 text-sm font-semibold text-white hover:bg-brand-navy disabled:opacity-50">{saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create draft'}</button></div>
  </form>;
}
