'use client';

import { BossSelect } from '@/components/shared/boss-select';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Info, ImagePlus, Video, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { inventoryRequest, type Vehicle, type VehicleImage } from '@/lib/inventory';
import { bossToast } from '@/components/shared/boss-toast';

type Field =
  | 'make'
  | 'model'
  | 'trim'
  | 'year'
  | 'vin'
  | 'mileage'
  | 'condition'
  | 'transmission'
  | 'fuelType'
  | 'engine'
  | 'colour'
  | 'price'
  | 'location'
  | 'description';
const initial: Record<Field, string> = {
  make: '',
  model: '',
  trim: '',
  year: '',
  vin: '',
  mileage: '',
  condition: '',
  transmission: '',
  fuelType: '',
  engine: '',
  colour: '',
  price: '',
  location: '',
  description: '',
};
const required: Field[] = ['make', 'model', 'year', 'price'];
const featureSections = [
  { key: 'performance', label: 'Performance & handling' },
  { key: 'comfort', label: 'Luxury & cabin comfort' },
  { key: 'safety', label: 'Technology & safety' },
  { key: 'climate', label: 'Road & climate suitability' },
] as const;
type FeatureKey = typeof featureSections[number]['key'];
const emptyGroups: Record<FeatureKey, string> = { performance: '', comfort: '', safety: '', climate: '' };
const sections: { title: string; fields: { key: Field; label: string; options?: string[] }[] }[] = [
  {
    title: 'Vehicle identification',
    fields: [
      { key: 'make', label: 'Make' },
      { key: 'model', label: 'Model' },
      { key: 'trim', label: 'Trim' },
      { key: 'year', label: 'Year' },
      { key: 'vin', label: 'VIN / chassis (internal)' },
    ],
  },
  {
    title: 'Specifications',
    fields: [
      { key: 'mileage', label: 'Mileage (km)' },
      { key: 'condition', label: 'Condition', options: ['New', 'Foreign used', 'Locally used'] },
      { key: 'transmission', label: 'Transmission', options: ['Automatic', 'Manual'] },
      { key: 'fuelType', label: 'Fuel type', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] },
      { key: 'engine', label: 'Engine' },
      { key: 'colour', label: 'Colour' },
    ],
  },
  {
    title: 'Listing details',
    fields: [
      { key: 'price', label: 'Price (₦)' },
      { key: 'location', label: 'Location' },
      { key: 'description', label: 'Description' },
    ],
  },
];

function formatPrice(value: string) {
  const [whole, decimal] = value.split('.');
  const grouped = (whole ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decimal === undefined ? grouped : `${grouped}.${decimal}`;
}

export function VehicleEditor({ mode = 'create', id }: { mode?: 'create' | 'edit'; id?: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [featured, setFeatured] = useState(false);
  const [publishAfterSave, setPublishAfterSave] = useState(false);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [savedPhotos, setSavedPhotos] = useState<VehicleImage[]>([]);
  const [featureGroups, setFeatureGroups] = useState<Record<FeatureKey, string>>(emptyGroups);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [savedVideo, setSavedVideo] = useState<string | null>(null);
  const [removingVideo, setRemovingVideo] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  function showError(text: string) {
    setMessage(text);
    bossToast.error(text);
  }
  const previews = useRef<Set<string>>(new Set());
  useEffect(() => () => { previews.current.forEach((preview) => URL.revokeObjectURL(preview)); }, []);
  function movePhoto(from: number, to: number) {
    setPhotos((current) => {
      const next = [...current];
      const [photo] = next.splice(from, 1);
      if (photo) next.splice(to, 0, photo);
      return next;
    });
  }
  async function moveSavedPhoto(from: number, to: number) {
    if (!id || reordering) return;
    const reordered = [...savedPhotos];
    const [photo] = reordered.splice(from, 1);
    if (!photo) return;
    reordered.splice(to, 0, photo);
    setReordering(true);
    try {
      const vehicle = await inventoryRequest<Vehicle>(`/${id}/images/order`, { method: 'PATCH', body: JSON.stringify({ imageIds: reordered.map(image => image.id) }) });
      setSavedPhotos(vehicle.images);
      bossToast.success('Photo order updated.');
    } catch (error) { showError(error instanceof Error ? error.message : 'Could not reorder photos.'); }
    finally { setReordering(false); }
  }
  function selectPhotos(files: FileList | null) {
    if (!files) return;
    const selected = Array.from(files);
    if (
      selected.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          file.size > 5 * 1024 * 1024 ||
          !file.size,
      )
    ) {
      showError('Choose JPEG, PNG, or WebP photos under 5 MB each.');
      return;
    }
    const added = selected.map((file) => ({ file, preview: URL.createObjectURL(file) }));
    added.forEach((photo) => previews.current.add(photo.preview));
    setPhotos((current) => [
      ...current,
      ...added,
    ]);
    setMessage('');
  }
  useEffect(() => {
    if (!id) return;
    inventoryRequest<Vehicle>(`/${id}`)
      .then((vehicle) => {
        setDraft(
          Object.fromEntries(
            Object.keys(initial).map((key) => [
              key,
              vehicle[key as Field] == null ? '' : String(vehicle[key as Field]),
            ]),
          ) as Record<Field, string>,
        );
        setFeatured(vehicle.isFeatured);
        setSavedPhotos(vehicle.images);
        setSavedVideo(vehicle.videoUrl);
        setFeatureGroups(Object.fromEntries(featureSections.map(({ key }) => [key, vehicle.featureGroups?.[key]?.join('\n') ?? ''])) as Record<FeatureKey, string>);
      })
      .catch((error) =>
        showError(error instanceof Error ? error.message : 'Could not load vehicle.'),
      )
      .finally(() => setLoading(false));
  }, [id]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    if (required.some((key) => !draft[key].trim())) {
      showError('Make, model, year and price are required.');
      return;
    }
    const year = Number(draft.year);
    if (!Number.isInteger(year) || year < 1886 || year > new Date().getFullYear() + 1) {
      showError('Enter a valid year.');
      return;
    }
    if (!/^\d{1,13}(\.\d{1,2})?$/.test(draft.price)) {
      showError('Enter a valid nonnegative price with at most two decimal places.');
      return;
    }
    if (draft.mileage && (!Number.isInteger(Number(draft.mileage)) || Number(draft.mileage) < 0)) {
      showError('Mileage must be a nonnegative whole number.');
      return;
    }
    if (mode === 'create' && publishAfterSave && !savedId && !photos.length) {
      showError('Add at least one photo before publishing.');
      return;
    }
    const grouped = Object.fromEntries(featureSections.map(({ key }) => [key, featureGroups[key].split(/\r?\n/).map(line => line.trim()).filter(Boolean)]));
    if (Object.values(grouped).some(items => items.length > 30 || items.some(item => item.length > 160))) {
      showError('Each feature category supports up to 30 features of 160 characters each.');
      return;
    }
    const body: Record<string, string | number | boolean | null | Record<string, string[]>> = {
      year,
      price: draft.price,
      isFeatured: featured,
      featureGroups: grouped,
    };
    for (const key of Object.keys(initial) as Field[]) {
      if (key === 'year' || key === 'price') continue;
      if (key === 'mileage') body[key] = draft[key] ? Number(draft[key]) : null;
      else if (required.includes(key)) body[key] = draft[key].trim();
      else body[key] = draft[key].trim() || null;
    }
    let persistedId = savedId;
    setSaving(true);
    try {
      const vehicle = savedId && mode === 'create'
        ? await inventoryRequest<Vehicle>(`/${savedId}`, { method: 'PATCH', body: JSON.stringify(body) })
        : await inventoryRequest<Vehicle>(mode === 'edit' ? `/${id}` : '', {
            method: mode === 'edit' ? 'PATCH' : 'POST',
            body: JSON.stringify(body),
          });
      setSavedId(vehicle.id);
      persistedId = vehicle.id;
      for (const photo of photos) {
        const form = new FormData();
        form.set('file', photo.file);
        const uploaded = await inventoryRequest<VehicleImage>(`/${vehicle.id}/images/upload`, { method: 'POST', body: form });
        setSavedPhotos((current) => [...current, uploaded]);
        setPhotos((current) => current.filter((item) => item !== photo));
      }
      if (videoFile) {
        const videoForm = new FormData();
        videoForm.set('file', videoFile);
        const uploaded = await inventoryRequest<{ videoUrl: string }>(`/${vehicle.id}/video/upload`, { method: 'POST', body: videoForm });
        setSavedVideo(uploaded.videoUrl);
        setVideoFile(null);
      }
      if (mode === 'create' && publishAfterSave) {
        await inventoryRequest(`/${vehicle.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'AVAILABLE', isPublished: true }),
        });
      }
      bossToast.success(mode === 'edit' ? 'Vehicle updated successfully.' : publishAfterSave ? 'Vehicle published successfully.' : 'Vehicle draft created successfully.');
      router.push(`/dev/admin/vehicles/${vehicle.id}`);
    } catch (error) {
      showError(`${error instanceof Error ? error.message : 'Could not save vehicle.'} ${persistedId ? 'The draft was saved; retry or open it from inventory.' : 'Check the details and retry.'}`);
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} noValidate className="space-y-6">
      {/* <div className="rounded-lg bg-[#e8ecff] px-4 py-3 text-xs text-brand-navy">
        <strong>Inventory</strong> — enter the details, choose photos, then review the listing
        before publishing.
      </div> */}
      <Link
        href="/dev/admin/vehicles"
        className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue hover:underline"
      >
        <ArrowLeft size={16} /> Back to vehicles
      </Link>
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-brand-blue">
          Inventory / {mode === 'edit' ? 'Edit listing' : 'New listing'}
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">
          {mode === 'edit' ? 'Edit vehicle' : 'Add a vehicle'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {mode === 'edit'
            ? 'Review and update listing details.'
            : 'Prepare a listing before it becomes visible to buyers.'}
        </p>
      </div>
      {loading && (
        <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm">
          Loading vehicle…
        </p>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <div className="space-y-5">
          {sections.map((section, index) => (
            <section
              key={section.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="mb-5 flex items-center gap-3">
                <span className="rounded-md bg-[#e8ecff] px-2 py-1 text-xs font-bold text-brand-blue">
                  0{index + 1}
                </span>
                <h2 className="text-lg font-bold text-brand-navy">{section.title}</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {section.fields.map((field) => (
                  <div
                    key={field.key}
                    className={field.key === 'description' ? 'sm:col-span-2' : ''}
                  >
                    <Label htmlFor={`vehicle-${field.key}`} className="mb-2">
                      {field.label}
                      {required.includes(field.key) && <span className="text-red-600"> *</span>}
                    </Label>
                    {field.key === 'description' ? (
                      <textarea
                        id={`vehicle-${field.key}`}
                        value={draft[field.key]}
                        onChange={(event) =>
                          setDraft({ ...draft, [field.key]: event.target.value })
                        }
                        rows={5}
                        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus-visible:outline-2 focus-visible:outline-brand-blue"
                      />
                    ) : field.options ? (
                      <BossSelect
                        id={`vehicle-${field.key}`}
                        value={draft[field.key]}
                        onChange={(event) =>
                          setDraft({ ...draft, [field.key]: event.target.value })
                        }
                        className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand-blue"
                      >
                        <option value="">Select {field.label.toLowerCase()}</option>
                        {field.options.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </BossSelect>
                    ) : field.key === 'price' ? (
                      <Input
                        id="vehicle-price"
                        className="h-11"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={formatPrice(draft.price)}
                        onChange={(event) => {
                          const raw = event.target.value.replace(/[₦,\s]/g, '');
                          if (/^\d{0,13}(?:\.\d{0,2})?$/.test(raw)) {
                            setDraft({ ...draft, price: raw });
                          }
                        }}
                      />
                    ) : (
                      <Input
                        id={`vehicle-${field.key}`}
                        className="h-11"
                        type={['year', 'mileage'].includes(field.key) ? 'number' : 'text'}
                        min={field.key === 'year' ? 1886 : 0}
                        step="1"
                        value={draft[field.key]}
                        onChange={(event) =>
                          setDraft({ ...draft, [field.key]: event.target.value })
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-bold text-brand-navy">Categorised equipment & features</h2><p className="mt-1 text-sm text-slate-500">Enter one real, verified feature per line. Empty groups stay hidden on the public listing.</p><div className="mt-5 grid gap-4 sm:grid-cols-2">{featureSections.map(({ key, label }) => <label key={key} className="text-sm font-semibold text-brand-navy">{label}<textarea value={featureGroups[key]} onChange={event => setFeatureGroups(current => ({ ...current, [key]: event.target.value }))} rows={5} placeholder="One feature per line" className="mt-2 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-brand-blue" /></label>)}</div></section>
        </div>
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-brand-navy">Vehicle photos</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose JPEG, PNG or WebP photos, up to 5 MB each. The first saved photo is the cover.
            </p>
            {mode === 'edit' && savedPhotos.length > 0 && <div className="mt-4"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-brand-navy">Saved photos</h3><Link href={`/dev/admin/vehicles/${id}`} className="text-xs font-semibold text-brand-blue hover:underline">Manage photos</Link></div><div className="mt-3 grid grid-cols-2 gap-3">{savedPhotos.map((photo, index) => <div key={photo.id} className="overflow-hidden rounded-lg border border-slate-200"><Image src={photo.url} alt={`Saved vehicle photo ${index + 1}`} width={320} height={320} unoptimized className="aspect-square w-full object-cover" /><div className="p-2"><p className="text-xs font-semibold text-brand-navy">{index === 0 ? 'Cover image' : `Image ${index + 1}`}</p><div className="mt-2 flex flex-wrap gap-2 text-xs">{index > 0 && <button type="button" disabled={reordering} onClick={() => void moveSavedPhoto(index, 0)} className="font-semibold text-brand-blue disabled:opacity-50">Make cover</button>}{index > 0 && <button type="button" disabled={reordering} onClick={() => void moveSavedPhoto(index, index - 1)} className="font-semibold text-brand-blue disabled:opacity-50">Move up</button>}</div></div></div>)}</div></div>}
            <label className="mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm font-semibold text-brand-blue hover:border-brand-blue">
              <ImagePlus size={28} />
              <span>Choose photos</span>
              <span className="text-xs font-normal text-slate-500">
                You can select multiple files
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={(event) => {
                  selectPhotos(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
            {photos.length > 0 && (
              <div className="mt-4"><h3 className="mb-3 text-sm font-semibold text-brand-navy">New photos to upload</h3><div className="grid grid-cols-2 gap-3">
                {photos.map((photo, index) => (
                  <div key={photo.preview} className="overflow-hidden rounded-lg border">
                    <div className="relative">
                    <Image
                      src={photo.preview}
                      alt={`Selected vehicle photo ${index + 1}`}
                      width={320}
                      height={320}
                      unoptimized
                      className="aspect-square w-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 rounded bg-white/90 px-2 py-1 text-xs font-semibold">
                      {index === 0 && !savedPhotos.length ? 'Photo 1 - Cover' : `New photo ${index + 1}`}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${photo.file.name}`}
                      onClick={() =>
                        setPhotos((current) => current.filter((item) => item !== photo))
                      }
                      className="absolute right-2 top-2 rounded-full bg-white p-1 text-slate-700"
                    >
                      <X size={16} />
                    </button>
                    </div>
                    <div className="flex flex-wrap gap-1 p-2 text-xs">
                      {index > 0 && <button type="button" onClick={() => movePhoto(index, 0)} className="rounded bg-[#e8ecff] px-2 py-1 font-semibold text-brand-blue">Make cover</button>}
                      {index > 0 && <button type="button" onClick={() => movePhoto(index, index - 1)} className="rounded border px-2 py-1 text-brand-navy">Move earlier</button>}
                      {index < photos.length - 1 && <button type="button" onClick={() => movePhoto(index, index + 1)} className="rounded border px-2 py-1 text-brand-navy">Move later</button>}
                    </div>
                  </div>
                ))}
              </div></div>
            )}
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 text-lg font-bold text-brand-navy"><Video size={19} className="text-brand-blue" />Vehicle video (optional)</h2><p className="mt-2 text-sm text-slate-500">Add an MP4 walkthrough, up to 30 MB. You can skip this now and add it later from the vehicle details page.</p>{savedVideo && <div className="mt-4"><video controls preload="metadata" src={savedVideo} className="aspect-video w-full rounded-lg bg-black" aria-label="Saved vehicle walkthrough" /><button type="button" disabled={removingVideo || saving || mode !== 'edit'} onClick={async () => { if (!id) return; setRemovingVideo(true); try { await inventoryRequest(`/${id}/video`, { method: 'DELETE' }); setSavedVideo(null); bossToast.success('Walkthrough removed from listing.'); } catch (error) { showError(error instanceof Error ? error.message : 'Could not remove walkthrough.'); } finally { setRemovingVideo(false); } }} className="mt-2 min-h-11 text-sm font-semibold text-red-700 disabled:opacity-50">Remove walkthrough</button></div>}<label className="mt-4 block rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-sm font-semibold text-brand-navy">{savedVideo ? 'Replace walkthrough' : 'Add walkthrough'}<input type="file" disabled={loading || saving || removingVideo} accept="video/mp4" onChange={event => { const file = event.target.files?.[0]; if (!file) return; if (file.type !== 'video/mp4' || !file.size || file.size > 30 * 1024 * 1024) { showError('Choose an MP4 video under 30 MB.'); event.target.value = ''; return; } if (videoPreview) { URL.revokeObjectURL(videoPreview); previews.current.delete(videoPreview); } const preview = URL.createObjectURL(file); previews.current.add(preview); setVideoPreview(preview); setVideoFile(file); event.target.value = ''; }} className="mt-2 block w-full rounded-lg border border-slate-200 p-3 text-sm font-normal" /></label>{videoFile && videoPreview && <video key={videoPreview} controls preload="metadata" src={videoPreview} aria-label="Selected vehicle video preview" className="mt-4 aspect-video w-full rounded-lg bg-black" />}{videoFile && <p className="mt-2 text-xs text-site-muted">{videoFile.name} will upload when you save this vehicle. <button type="button" disabled={saving} onClick={() => { setVideoFile(null); setVideoPreview(null); }} className="font-semibold text-brand-blue underline">Remove selection</button></p>}</section>
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-brand-navy">Publishing</h2>
            <p className="mt-2 text-sm text-slate-600">
              Publication requires at least one uploaded photo. A published vehicle is marked available.
            </p>
            {mode === 'create' && <label className="mt-4 flex items-center gap-2 text-sm text-brand-navy"><input type="checkbox" checked={publishAfterSave} onChange={(event) => setPublishAfterSave(event.target.checked)} /> Publish publicly after saving and uploading photos</label>}
            <label className="mt-4 flex items-center gap-2 text-sm text-brand-navy">
              <input
                type="checkbox"
                checked={featured}
                onChange={(event) => setFeatured(event.target.checked)}
              />{' '}
              Feature on public site after publication
            </label>
            <div className="mt-5 flex items-start gap-2 rounded-lg bg-[#e8ecff] p-3 text-xs text-brand-navy">
              <Info size={16} className="shrink-0" /> {mode === 'create' && publishAfterSave ? 'After the photos upload, this listing will become visible to buyers.' : 'You can publish the listing later from its detail page.'}
            </div>
          </section>
        </div>
      </div>
      {message && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {message}
        </p>
      )}
      <div className="flex justify-end border-t border-slate-200 pt-5">
        <button
          type="submit"
          disabled={loading || saving}
          className="min-h-11 rounded-lg bg-brand-blue px-5 text-sm font-semibold text-white hover:bg-brand-navy disabled:opacity-50"
        >
          {saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : publishAfterSave ? 'Create and publish' : 'Create draft'}
        </button>
      </div>
    </form>
  );
}
