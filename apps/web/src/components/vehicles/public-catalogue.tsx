'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, CarFront, Search, SlidersHorizontal, X } from 'lucide-react';
import { PublicVehicleCard } from './public-vehicle-card';
import { BossSelect } from '@/components/shared/boss-select';
import { publicRequest, type PublicContact, type PublicVehicleList } from '@/lib/public-site';

type Filters = { search: string; make: string; model: string; location: string; featured: boolean; minPrice: string; maxPrice: string; minYear: string; maxYear: string; condition: string; transmission: string; sort: string };
type FilterOptions = { makes: string[]; models: { make: string; model: string }[]; locations: string[]; conditions: string[]; transmissions: string[] };
const noOptions: FilterOptions = { makes: [], models: [], locations: [], conditions: [], transmissions: [] };
const empty: Filters = { search: '', make: '', model: '', location: '', featured: false, minPrice: '', maxPrice: '', minYear: '', maxYear: '', condition: '', transmission: '', sort: 'newest' };
const queryKeys = ['search', 'make', 'model', 'location', 'minPrice', 'maxPrice', 'minYear', 'maxYear', 'condition', 'transmission'] as const;
function toQuery(filters: Filters) { const query = new URLSearchParams(); for (const key of queryKeys) if (filters[key]) query.set(key, filters[key]); if (filters.featured) query.set('featured', 'true'); if (filters.sort !== 'newest') query.set('sort', filters.sort); return query; }

function FilterFields({ draft, setDraft, submit, clear, prefix, options }: {
  draft: Filters;
  setDraft: React.Dispatch<React.SetStateAction<Filters>>;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  clear: () => void;
  prefix: string;
  options: FilterOptions;
}) {
  return <form onSubmit={submit} className="mt-6 space-y-6 border-t border-site-line pt-6">
    <div><label htmlFor={`${prefix}-search`} className="text-sm font-semibold text-brand-navy">Search cars</label><div className="relative mt-2"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-site-muted"/><input id={`${prefix}-search`} value={draft.search} maxLength={100} onChange={event => setDraft(current => ({ ...current, search: event.target.value }))} placeholder="Make or model" className="h-12 w-full rounded-lg border border-site-line pl-10 pr-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"/></div></div>
    <div><label htmlFor={`${prefix}-make`} className="text-sm font-semibold text-brand-navy">Make</label><BossSelect id={`${prefix}-make`} value={draft.make} onChange={event => setDraft(current => ({ ...current, make: event.target.value, model: '' }))} className="mt-2 h-12 w-full"><option value="">All makes</option>{options.makes.map(make => <option key={make} value={make}>{make}</option>)}</BossSelect></div>
    <div><label htmlFor={`${prefix}-model`} className="text-sm font-semibold text-brand-navy">Model</label><BossSelect id={`${prefix}-model`} value={draft.model} onChange={event => setDraft(current => ({ ...current, model: event.target.value }))} className="mt-2 h-12 w-full"><option value="">All models</option>{[...new Set(options.models.filter(item => !draft.make || item.make.toLowerCase() === draft.make.toLowerCase()).map(item => item.model))].map(model => <option key={model} value={model}>{model}</option>)}</BossSelect></div>
    <div><label htmlFor={`${prefix}-location`} className="text-sm font-semibold text-brand-navy">Location</label><BossSelect id={`${prefix}-location`} value={draft.location} onChange={event => setDraft(current => ({ ...current, location: event.target.value }))} className="mt-2 h-12 w-full"><option value="">All locations</option>{options.locations.map(location => <option key={location} value={location}>{location}</option>)}</BossSelect></div>
    <fieldset><legend className="text-sm font-semibold text-brand-navy">Price range (₦)</legend><div className="mt-2 grid grid-cols-2 gap-2">{(['minPrice', 'maxPrice'] as const).map(key => <label key={key}><span className="sr-only">{key === 'minPrice' ? 'Minimum price' : 'Maximum price'}</span><input type="number" min="0" step="1" value={draft[key]} onChange={event => setDraft(current => ({ ...current, [key]: event.target.value }))} placeholder={key === 'minPrice' ? 'Minimum' : 'Maximum'} className="h-12 w-full rounded-lg border border-site-line px-2 text-sm" /></label>)}</div></fieldset>
    <fieldset><legend className="text-sm font-semibold text-brand-navy">Year range</legend><div className="mt-2 grid grid-cols-2 gap-2">{(['minYear', 'maxYear'] as const).map(key => <label key={key}><span className="sr-only">{key === 'minYear' ? 'Minimum year' : 'Maximum year'}</span><input type="number" min="1886" step="1" value={draft[key]} onChange={event => setDraft(current => ({ ...current, [key]: event.target.value }))} placeholder={key === 'minYear' ? 'From' : 'To'} className="h-12 w-full rounded-lg border border-site-line px-2 text-sm" /></label>)}</div></fieldset>
    <div><label htmlFor={`${prefix}-condition`} className="text-sm font-semibold text-brand-navy">Condition</label><BossSelect id={`${prefix}-condition`} value={draft.condition} onChange={event => setDraft(current => ({ ...current, condition: event.target.value }))} className="mt-2 h-12 w-full"><option value="">All conditions</option>{options.conditions?.map(value => <option key={value} value={value}>{value}</option>)}</BossSelect></div>
    <div><label htmlFor={`${prefix}-transmission`} className="text-sm font-semibold text-brand-navy">Transmission</label><BossSelect id={`${prefix}-transmission`} value={draft.transmission} onChange={event => setDraft(current => ({ ...current, transmission: event.target.value }))} className="mt-2 h-12 w-full"><option value="">All transmissions</option>{options.transmissions?.map(value => <option key={value} value={value}>{value}</option>)}</BossSelect></div>
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-brand-navy"><input type="checkbox" checked={draft.featured} onChange={event => setDraft(current => ({ ...current, featured: event.target.checked }))} className="size-4 accent-brand-blue" />Featured vehicles only</label>
    <div className="space-y-2 border-t border-site-line pt-5"><button type="submit" className="min-h-11 w-full rounded-lg bg-brand-blue px-5 text-sm font-bold text-white hover:bg-brand-navy">Apply filters</button><button type="button" onClick={clear} className="min-h-11 w-full rounded-lg border border-site-line bg-white px-5 text-sm font-semibold text-brand-navy hover:bg-site-canvas">Clear filters</button></div>
  </form>;
}

export function PublicCatalogue() {
  const [draft, setDraft] = useState<Filters>(empty);
  const [filters, setFilters] = useState<Filters>(empty);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PublicVehicleList | null>(null);
  const [contactPhone, setContactPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [revision, setRevision] = useState(0);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [options, setOptions] = useState<FilterOptions>(noOptions);

  useEffect(() => {
    let active = true;
    void publicRequest<PublicContact>('contact').then(result => { if (active) setContactPhone(result.contactPhone); }).catch(() => {});
    void publicRequest<FilterOptions>('vehicles/filters').then(result => { if (active) setOptions(result); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!mobileFilters) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    document.querySelector<HTMLElement>('#mobile-catalogue-filters button[aria-label="Close filters"]')?.focus();
    function onEscape(event: KeyboardEvent) { if (event.key === 'Escape') setMobileFilters(false); }
    document.addEventListener('keydown', onEscape);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onEscape); previousFocus?.focus(); };
  }, [mobileFilters]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initial: Filters = {
      ...empty,
      search: (params.get('search') ?? '').slice(0, 100),
      make: (params.get('make') ?? '').slice(0, 100),
      model: (params.get('model') ?? '').slice(0, 100),
      location: (params.get('location') ?? '').slice(0, 160),
      featured: params.get('featured') === 'true',
    };
    for (const key of ['minPrice', 'maxPrice', 'minYear', 'maxYear', 'condition', 'transmission'] as const) initial[key] = (params.get(key) ?? '').slice(0, 60);
    if (['newest', 'oldest', 'price_asc', 'price_desc', 'year_desc', 'year_asc'].includes(params.get('sort') ?? '')) initial.sort = params.get('sort')!;
    const requestedPage = Number(params.get('page'));
    const timer = window.setTimeout(() => { setDraft(initial); setFilters(initial); setPage(Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1); setReady(true); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const load = useCallback(async () => {
    const query = new URLSearchParams({ page: String(page), pageSize: '6' });
    if (filters.search) query.set('search', filters.search);
    if (filters.make) query.set('make', filters.make);
    if (filters.model) query.set('model', filters.model);
    if (filters.location) query.set('location', filters.location);
    if (filters.featured) query.set('featured', 'true');
    for (const key of ['minPrice', 'maxPrice', 'minYear', 'maxYear', 'condition', 'transmission'] as const) if (filters[key]) query.set(key, filters[key]);
    query.set('sort', filters.sort);
    return publicRequest<PublicVehicleList>(`vehicles?${query}`);
  }, [filters, page]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      void load().then(result => { if (!active) return; if (result.total > 0 && page > Math.ceil(result.total / result.pageSize)) { const lastPage = Math.ceil(result.total / result.pageSize); setPage(lastPage); const query = toQuery(filters); if (lastPage > 1) query.set('page', String(lastPage)); window.history.replaceState(null, '', `/vehicles${query.size ? `?${query}` : ''}`); return; } setData(result); }).catch(cause => { if (active) { setData(null); setError(cause instanceof Error ? cause.message : 'Could not load vehicles.'); } }).finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [load, ready, revision, filters, page]);

  const filtered = Boolean(filters.search || filters.make || filters.model || filters.location || filters.featured || filters.minPrice || filters.maxPrice || filters.minYear || filters.maxYear || filters.condition || filters.transmission);
  const chips = [
    ...(filters.search ? [{ label: `Search: ${filters.search}`, key: 'search' as const }] : []),
    ...(filters.make ? [{ label: `Make: ${filters.make}`, key: 'make' as const }] : []),
    ...(filters.model ? [{ label: `Model: ${filters.model}`, key: 'model' as const }] : []),
    ...(filters.location ? [{ label: `Location: ${filters.location}`, key: 'location' as const }] : []),
    ...(filters.featured ? [{ label: 'Featured', key: 'featured' as const }] : []),
    ...(['minPrice', 'maxPrice', 'minYear', 'maxYear', 'condition', 'transmission'] as const).filter(key => filters[key]).map(key => ({ label: `${({ minPrice: 'Min price', maxPrice: 'Max price', minYear: 'From year', maxYear: 'To year', condition: 'Condition', transmission: 'Transmission' })[key]}: ${filters[key]}`, key })),
  ];
  function apply(next: Filters) {
    setValidationError(''); setDraft(next); setFilters(next); setPage(1); setMobileFilters(false);
    const query = toQuery(next);
    window.history.replaceState(null, '', `/vehicles${query.size ? `?${query}` : ''}`);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.minPrice && draft.maxPrice && Number(draft.minPrice) > Number(draft.maxPrice)) { setValidationError('Minimum price must not exceed maximum price.'); return; }
    if (draft.minYear && draft.maxYear && Number(draft.minYear) > Number(draft.maxYear)) { setValidationError('Minimum year must not exceed maximum year.'); return; }
    setValidationError(''); apply({ ...draft, search: draft.search.trim() });
  }
  function clear() { apply(empty); }
  function goToPage(next: number) {
    setPage(next);
    const query = toQuery(filters);
    if (next > 1) query.set('page', String(next));
    window.history.replaceState(null, '', `/vehicles${query.size ? `?${query}` : ''}`);
    document.getElementById('catalogue-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return <>
    <div className="bg-brand-navy text-white"><div className="mx-auto max-w-[1320px] px-4 pb-16 pt-12 sm:px-5 sm:pb-20 sm:pt-16 lg:px-6"><div className="flex flex-wrap items-center gap-2 text-xs text-blue-100"><Link href="/" className="hover:text-brand-blue">Home</Link><span>/</span><span className="font-semibold text-brand-yellow">Buy a car</span></div><p className="mt-8 text-xs font-bold uppercase tracking-[.18em] text-brand-yellow">Browse inventory</p><h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">Find a car that fits your next move.</h1><p className="mt-4 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">Search vehicles currently available from Boss Dealer Autos, then send an enquiry about a car you like.</p></div></div>
    <section className="bg-site-canvas py-10 sm:py-14"><div className="mx-auto max-w-[1320px] px-4 sm:px-5 lg:px-6">      <div className="grid gap-7 lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start">
      <aside aria-label="Filter vehicles" className="hidden rounded-xl border border-site-line bg-white p-5 shadow-sm lg:block"><h2 className="flex items-center gap-2 text-lg font-bold text-brand-navy"><SlidersHorizontal size={19} className="text-brand-blue" />Filter vehicles</h2><p className="mt-1 text-xs text-site-muted">Narrow down the available cars.</p><FilterFields draft={draft} setDraft={setDraft} submit={submit} clear={clear} prefix="desktop" options={options} /></aside>
      <div id="catalogue-results" className="min-w-0 scroll-mt-6">
      <button type="button" onClick={() => setMobileFilters(true)} aria-expanded={mobileFilters} aria-controls="mobile-catalogue-filters" className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-site-line bg-white px-4 text-sm font-semibold text-brand-navy lg:hidden"><SlidersHorizontal size={17} />Filters{chips.filter(chip => chip.key !== 'search').length > 0 && ` (${chips.filter(chip => chip.key !== 'search').length})`}</button>
      <div className="flex flex-wrap items-end justify-between gap-3 pb-5"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-brand-blue">Live inventory</p><h2 className="mt-2 text-2xl font-bold text-brand-navy sm:text-3xl">Available vehicles</h2><p role="status" className="mt-1 text-sm text-site-muted">{loading ? 'Loading vehicles…' : error ? 'Inventory unavailable' : `${data?.total ?? 0} vehicle${data?.total === 1 ? '' : 's'} found`}</p></div><label className="text-sm font-semibold text-brand-navy">Sort by <BossSelect value={filters.sort} onChange={event => { setDraft(current => ({ ...current, sort: event.target.value })); apply({ ...filters, sort: event.target.value }); }} className="mt-1 h-11 min-w-44"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="year_desc">Year: newest first</option><option value="year_asc">Year: oldest first</option></BossSelect></label></div>
      {filtered && <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Applied filters">{chips.map(chip => <button key={chip.key} type="button" onClick={() => apply({ ...filters, [chip.key]: chip.key === 'featured' ? false : '' })} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-blue-100 bg-white px-3 text-xs font-semibold text-brand-blue hover:border-brand-blue">{chip.label}<X size={13} aria-hidden="true" /><span className="sr-only">Remove filter</span></button>)}<button type="button" onClick={clear} className="min-h-9 px-2 text-xs font-semibold text-brand-blue underline">Clear all</button></div>}
      {validationError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{validationError}</p>}
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-white p-8 text-center"><h3 className="font-bold text-brand-navy">Could not load vehicles</h3><p className="mt-2 text-sm text-site-muted">{error}</p><button type="button" onClick={() => setRevision(value => value + 1)} className="mt-5 min-h-11 rounded-lg bg-brand-blue px-5 text-sm font-semibold text-white">Try again</button></div> : loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading vehicles">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-80 animate-pulse rounded-xl border border-site-line bg-white" />)}</div> : data?.items.length ? <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data.items.map(vehicle => <PublicVehicleCard key={vehicle.id} vehicle={vehicle} contactPhone={contactPhone} />)}</div>{data.total > data.pageSize && <nav aria-label="Catalogue pages" className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-site-line bg-white p-3 sm:p-4"><p className="text-xs font-semibold text-site-muted">Showing {(page - 1) * data.pageSize + 1} – {Math.min(page * data.pageSize, data.total)} of {data.total} vehicles</p><div className="flex flex-wrap items-center gap-1.5"><button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => goToPage(page - 1)} className="min-h-10 rounded-lg border border-site-line px-3 text-xs font-semibold text-brand-navy disabled:opacity-40">Previous</button>{Array.from({ length: Math.ceil(data.total / data.pageSize) }, (_, index) => index + 1).filter(number => number === 1 || number === Math.ceil(data.total / data.pageSize) || Math.abs(number - page) <= 1).map((number, index, visible) => <span key={number} className="inline-flex items-center gap-1.5">{index > 0 && number - (visible[index - 1] ?? number) > 1 && <span aria-hidden="true" className="px-1 text-site-muted">…</span>}<button type="button" aria-label={`Page ${number}`} aria-current={number === page ? 'page' : undefined} onClick={() => goToPage(number)} className={`size-10 rounded-lg text-xs font-semibold ${number === page ? 'bg-brand-blue text-white' : 'bg-site-canvas text-brand-navy hover:bg-blue-50'}`}>{number}</button></span>)}<button type="button" disabled={page * data.pageSize >= data.total} onClick={() => goToPage(page + 1)} className="min-h-10 rounded-lg border border-site-line px-3 text-xs font-semibold text-brand-navy disabled:opacity-40">Next</button></div></nav>}</> : <div className="rounded-xl border border-site-line bg-white px-6 py-16 text-center"><CarFront size={32} className="mx-auto text-brand-blue" /><h3 className="mt-4 text-xl font-bold text-brand-navy">{filtered ? 'No matching vehicles' : 'No vehicles available right now'}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-site-muted">{filtered ? 'Try another make, model or location, or clear the filters.' : 'Please check back as new vehicles are published.'}</p>{filtered && <button type="button" onClick={clear} className="mt-5 min-h-11 rounded-lg border border-site-line px-5 text-sm font-semibold text-brand-blue">Clear filters</button>}</div>}
      </div></div>
      {mobileFilters && <div className="fixed inset-0 z-50 lg:hidden"><button type="button" aria-label="Close filters" onClick={() => setMobileFilters(false)} className="absolute inset-0 bg-brand-navy/60" /><aside id="mobile-catalogue-filters" role="dialog" aria-modal="true" aria-label="Filter vehicles" className="absolute inset-y-0 right-0 w-[min(90vw,380px)] overflow-y-auto bg-white p-6 shadow-xl"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-bold text-brand-navy"><SlidersHorizontal size={19} className="text-brand-blue" />Filter vehicles</h2><button type="button" aria-label="Close filters" onClick={() => setMobileFilters(false)} className="grid size-11 place-items-center rounded-lg border border-site-line"><X size={19} /></button></div>{validationError && <p role="alert" className="mt-4 text-sm text-red-700">{validationError}</p>}<FilterFields draft={draft} setDraft={setDraft} submit={submit} clear={clear} prefix="mobile" options={options} /></aside></div>}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-xl bg-brand-navy p-6 text-white sm:p-8"><div><p className="text-xs font-bold uppercase tracking-widest text-brand-yellow">Looking for something specific?</p><h3 className="mt-2 text-xl font-bold">Tell us about the car you want.</h3><p className="mt-2 text-sm text-blue-100">You can share a vehicle preference with our import team.</p></div><Link href="/import" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-brand-navy hover:bg-blue-50">Import a car <ArrowRight size={16} /></Link></div>
    </div></section>
  </>;
}
