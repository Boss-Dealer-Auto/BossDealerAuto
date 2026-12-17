'use client';

import { BossSelect } from '@/components/shared/boss-select';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowUpRight,
  Globe,
  GlobeLock,
  MapPin,
  ImagePlus,
  Pencil,
  Trash2,
  Video,
} from 'lucide-react';
import { BossButton } from '@/components/shared/boss-button';
import {
  VehicleStatusBadge,
  type VehicleStatus as BadgeStatus,
} from '@/components/vehicles/vehicle-status-badge';
import { use, useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/layout/admin-shell';
import { inventoryRequest, type Vehicle, type VehicleStatus } from '@/lib/inventory';

const statuses: VehicleStatus[] = ['DRAFT', 'AVAILABLE', 'RESERVED', 'SOLD', 'ARCHIVED'];
export default function VehicleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [status, setStatus] = useState<VehicleStatus>('DRAFT');
  const [published, setPublished] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const record = await inventoryRequest<Vehicle>(`/${id}`);
      setVehicle(record);
      setStatus(record.status);
      setPublished(record.isPublished);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load vehicle.');
    }
  }, [id]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function action(task: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
      await load();
      setNotice(success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }
  async function uploadPhotos(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      for (const file of Array.from(files)) {
        if (
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          !file.size ||
          file.size > 5 * 1024 * 1024
        )
          throw new Error('Choose JPEG, PNG or WebP photos under 5 MB each.');
        const form = new FormData();
        form.set('file', file);
        await inventoryRequest(`/${id}/images/upload`, { method: 'POST', body: form });
      }
      await load();
      setNotice('Photos uploaded. Review the cover and order below.');
    } catch (cause) {
      await load();
      setError(cause instanceof Error ? cause.message : 'Photo upload failed.');
    } finally {
      setBusy(false);
    }
  }
  const selected = vehicle?.images[0];
  return (
    <AdminShell active="Vehicles">
      <div className="mx-auto max-w-7xl space-y-6">
        <Link
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue hover:underline"
          href="/dev/admin/vehicles"
        >
          <ArrowLeft size={17} /> Back to vehicles
        </Link>
        {error && (
          <div
            role="alert"
            className="flex flex-wrap justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {notice}
          </p>
        )}
        {!vehicle ? (
          <div
            role="status"
            className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-600"
          >
            {error ? 'Vehicle details are unavailable.' : 'Loading vehicle details…'}
          </div>
        ) : (
          <>
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
                    {vehicle.year} {vehicle.make} {vehicle.model}
                  </h1>
                  <VehicleStatusBadge status={vehicle.status.toLowerCase() as BadgeStatus} />
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin size={14} />
                  {vehicle.location || 'Location not recorded'}
                  {vehicle.trim && <span> · {vehicle.trim}</span>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {vehicle.isPublished && (
                  <Link
                    href={`/vehicles/${vehicle.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    View public listing
                    <ArrowUpRight size={15} />
                  </Link>
                )}
                <Link
                  href={`/dev/admin/vehicles/${id}/edit`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue"
                >
                  <Pencil size={15} />
                  Edit details
                </Link>
              </div>
            </header>
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
              <div className="min-w-0 space-y-5">
                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
                    <div>
                      <h2 className="text-sm font-semibold text-brand-navy">Vehicle photos</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        The first photo is the cover. Move another photo to the front to change it.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">
                      {vehicle.images.length} photos
                    </span>
                  </div>
                  {selected ? (
                    <div className="relative aspect-[16/10] bg-slate-100 sm:aspect-video">
                      <Image
                        src={selected.url}
                        alt={`${vehicle.year} ${vehicle.make} ${vehicle.model} cover photo`}
                        fill
                        sizes="(max-width: 1280px) 100vw, 800px"
                        unoptimized
                        className="object-contain"
                      />
                      <span className="absolute left-4 top-4 rounded-full bg-brand-navy px-3 py-1 text-xs font-bold text-white">
                        Cover photo
                      </span>
                    </div>
                  ) : (
                    <div className="flex aspect-video items-center justify-center bg-slate-50 text-sm text-slate-500">
                      No photos uploaded yet
                    </div>
                  )}
                  {vehicle.images.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5">
                      {vehicle.images.map((image, index) => (
                        <div
                          key={image.id}
                          className="min-w-0 rounded-lg border border-slate-200 p-2"
                        >
                          <Image
                            src={image.url}
                            alt={`${vehicle.make} ${vehicle.model} image ${index + 1}`}
                            width={320}
                            height={180}
                            unoptimized
                            className="aspect-video w-full rounded object-cover"
                          />
                          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-brand-navy">
                              {index === 0 ? 'Cover' : `Image ${index + 1}`}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Remove image ${index + 1}`}
                              className="rounded p-1 text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50"
                              onClick={() => {
                                if (window.confirm('Remove this image?'))
                                  void action(
                                    () =>
                                      inventoryRequest(`/${id}/images/${image.id}`, {
                                        method: 'DELETE',
                                      }),
                                    'Image removed.',
                                  );
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                          {index > 0 && (
                            <button
                              type="button"
                              disabled={busy}
                              className="mt-2 text-xs font-semibold text-brand-blue hover:underline disabled:opacity-50"
                              onClick={() => {
                                const ids = vehicle.images.map((item) => item.id);
                                ids.splice(index, 1);
                                ids.unshift(image.id);
                                void action(
                                  () =>
                                    inventoryRequest(`/${id}/images/order`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ imageIds: ids }),
                                    }),
                                  'Cover image updated.',
                                );
                              }}
                            >
                              Set as cover
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="border-t border-slate-100 p-4 sm:p-5">
                    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-semibold text-brand-blue hover:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/25">
                      <ImagePlus size={25} aria-hidden="true" />
                      <span>Add vehicle photos</span>
                      <span className="text-xs font-normal text-slate-500">
                        JPEG, PNG or WebP · Up to 5 MB each
                      </span>
                      <input
                        disabled={busy}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="sr-only"
                        onChange={(event) => {
                          void uploadPhotos(event.target.files);
                          event.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </section>
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
                    <Video size={20} className="text-brand-blue" /> Vehicle video
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Add a walkthrough for buyers. MP4, up to 30 MB.
                  </p>
                  {vehicle.videoUrl ? (
                    <div className="mt-4">
                      <video
                        controls
                        preload="metadata"
                        src={vehicle.videoUrl}
                        className="aspect-video w-full rounded-lg bg-black"
                        aria-label="Vehicle walkthrough"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void action(
                            () => inventoryRequest(`/${id}/video`, { method: 'DELETE' }),
                            'Vehicle video removed.',
                          )
                        }
                        className="mt-2 min-h-11 text-sm font-semibold text-red-700 disabled:opacity-50"
                      >
                        Remove video
                      </button>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                      No video added. You can upload one here even if you skipped it during
                      creation.
                    </p>
                  )}
                  <label className="mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-semibold text-brand-blue hover:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/25">
                    <Video size={25} aria-hidden="true" />
                    <span>
                      {busy
                        ? 'Please wait…'
                        : vehicle.videoUrl
                          ? 'Replace vehicle video'
                          : 'Add vehicle video'}
                    </span>
                    <span className="text-xs font-normal text-slate-500">
                      Uploads immediately after selection
                    </span>
                    <input
                      disabled={busy}
                      type="file"
                      accept="video/mp4"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        if (
                          file.type !== 'video/mp4' ||
                          !file.size ||
                          file.size > 30 * 1024 * 1024
                        ) {
                          setError('Choose an MP4 video under 30 MB.');
                          return;
                        }
                        const form = new FormData();
                        form.set('file', file);
                        void action(
                          () =>
                            inventoryRequest(`/${id}/video/upload`, { method: 'POST', body: form }),
                          'Vehicle video uploaded.',
                        );
                      }}
                    />
                  </label>
                </section>
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="text-sm font-semibold text-brand-navy">Equipment & features</h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {(
                      [
                        ['performance', 'Performance & handling'],
                        ['comfort', 'Luxury & cabin comfort'],
                        ['safety', 'Technology & safety'],
                        ['climate', 'Road & climate suitability'],
                      ] as const
                    ).map(([key, title]) => (
                      <div key={key} className="rounded-lg bg-slate-50 p-4">
                        <h3 className="text-xs font-bold uppercase text-brand-blue">{title}</h3>
                        <p className="mt-2 text-sm text-brand-navy">
                          {vehicle.featureGroups?.[key]?.length
                            ? vehicle.featureGroups[key].join(' · ')
                            : 'No features recorded'}
                        </p>
                      </div>
                    ))}
                  </div>
                  {vehicle.features?.length ? (
                    <p className="mt-4 text-sm text-slate-600">
                      Other features: {vehicle.features.join(' · ')}
                    </p>
                  ) : null}
                </section>
                <DetailSection
                  title="Vehicle identification"
                  rows={[
                    ['Make', vehicle.make],
                    ['Model', vehicle.model],
                    ['Trim', vehicle.trim],
                    ['Year', vehicle.year],
                    ['VIN / chassis (internal)', vehicle.vin],
                  ]}
                />
                <DetailSection
                  title="Specifications"
                  rows={[
                    [
                      'Mileage',
                      vehicle.mileage == null
                        ? null
                        : `${Number(vehicle.mileage).toLocaleString()} km`,
                    ],
                    ['Condition', vehicle.condition],
                    ['Transmission', vehicle.transmission],
                    ['Fuel type', vehicle.fuelType],
                    ['Engine', vehicle.engine],
                    ['Colour', vehicle.colour],
                  ]}
                />
                <DetailSection
                  title="Listing details"
                  rows={[
                    [
                      'Price',
                      `${vehicle.currency} ${Number(vehicle.price).toLocaleString('en-NG')}`,
                    ],
                    ['Location', vehicle.location],
                    ['Description', vehicle.description],
                    ['Featured', vehicle.isFeatured ? 'Yes' : 'No'],
                  ]}
                />
              </div>
              <aside className="min-w-0 space-y-5">
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <p className="text-xs font-medium text-slate-500">Asking price</p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-brand-navy">
                    {vehicle.currency === 'NGN' ? '₦' : `${vehicle.currency} `}
                    {Number(vehicle.price).toLocaleString('en-NG')}
                  </p>
                  <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm">
                    {vehicle.isPublished ? (
                      <Globe size={16} className="text-emerald-600" />
                    ) : (
                      <GlobeLock size={16} className="text-slate-400" />
                    )}
                    <span className={vehicle.isPublished ? 'text-emerald-700' : 'text-slate-500'}>
                      {vehicle.isPublished
                        ? 'Visible on the customer website'
                        : 'Hidden from the customer website'}
                    </span>
                  </div>
                  {!vehicle.isPublished && (
                    <ul className="mt-3 space-y-1 text-xs text-slate-500">
                      {vehicle.status !== 'AVAILABLE' && (
                        <li>Set stock status to Available before publishing.</li>
                      )}
                      {!vehicle.images.length && (
                        <li>Add at least one vehicle photo before publishing.</li>
                      )}
                    </ul>
                  )}
                  <p className="mt-4 break-all text-xs text-slate-400">Stock ID: {vehicle.id}</p>
                </section>
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="text-sm font-semibold text-brand-navy">Publication</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Only available vehicles with at least one photo can be published.
                  </p>
                  <label
                    htmlFor="vehicle-status"
                    className="mt-5 block text-sm font-semibold text-brand-navy"
                  >
                    Status
                  </label>
                  <BossSelect
                    id="vehicle-status"
                    value={status}
                    onChange={(event) => {
                      const next = event.target.value as VehicleStatus;
                      setStatus(next);
                      if (next !== 'AVAILABLE') setPublished(false);
                    }}
                    className="mt-2 w-full"
                  >
                    {statuses.map((item) => (
                      <option key={item} value={item}>
                        {item[0] + item.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </BossSelect>
                  <label className="mt-5 flex items-start gap-3 text-sm text-brand-navy">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-brand-blue"
                      disabled={status !== 'AVAILABLE' || !vehicle.images.length}
                      checked={published}
                      onChange={(event) => setPublished(event.target.checked)}
                    />
                    <span>
                      Published publicly
                      <span className="mt-1 block text-xs font-normal text-slate-500">
                        Buyers can see this listing when enabled.
                      </span>
                    </span>
                  </label>
                  <BossButton
                    className="mt-6 w-full"
                    disabled={
                      busy || (status === vehicle.status && published === vehicle.isPublished)
                    }
                    onClick={() =>
                      void action(
                        () =>
                          inventoryRequest(`/${id}/status`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status, isPublished: published }),
                          }),
                        'Publication updated.',
                      )
                    }
                  >
                    {busy ? 'Saving…' : 'Save status'}
                  </BossButton>
                </section>
                <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="text-sm font-semibold text-brand-navy">Record activity</h2>
                  <dl className="mt-4 space-y-4 text-sm">
                    <div>
                      <dt className="text-slate-500">Created</dt>
                      <dd className="mt-1 font-semibold text-brand-navy">
                        {new Date(vehicle.createdAt).toLocaleString('en-NG')}
                      </dd>
                    </div>
                    <div className="border-t border-slate-100 pt-4">
                      <dt className="text-slate-500">Last updated</dt>
                      <dd className="mt-1 font-semibold text-brand-navy">
                        {new Date(vehicle.updatedAt).toLocaleString('en-NG')}
                      </dd>
                    </div>
                  </dl>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}

function DetailSection({
  title,
  rows,
}: {
  title: string;
  rows: [string, string | number | null | undefined][];
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-sm font-semibold text-brand-navy">{title}</h2>
      <dl className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0 border-b border-slate-100 pb-3">
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold text-brand-navy">
              {value === null || value === undefined || value === '' ? '—' : value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
