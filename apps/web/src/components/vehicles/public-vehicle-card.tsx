import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Camera, Gauge, MapPin, MessageCircle } from 'lucide-react';
import { formatPublicPrice, whatsappVehicleUrl, type PublicVehicle } from '@/lib/public-site';

export function PublicVehicleCard({ vehicle, contactPhone }: { vehicle: PublicVehicle; contactPhone?: string | null }) {
  const title = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.trim ? ` ${vehicle.trim}` : ''}`;
  const whatsapp = whatsappVehicleUrl(contactPhone ?? null, vehicle);
  const detail = `/vehicles/${encodeURIComponent(vehicle.slug)}`;

  return <article className="group min-w-0 overflow-hidden rounded-2xl border border-site-line bg-white shadow-sm transition-shadow hover:shadow-lg">
    <Link href={detail} aria-label={`View ${title}`} className="relative block aspect-[16/9] overflow-hidden bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-blue">
      {vehicle.images[0]?.url ? <Image src={vehicle.images[0].url} alt={title} fill unoptimized sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-300 group-hover:scale-105" /> : <span className="flex h-full items-center justify-center text-sm text-site-muted">Photo coming soon</span>}
      <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2 py-1 text-[11px] font-bold text-brand-navy shadow-sm">Available</span>
      {vehicle.images.length > 0 && <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-brand-navy/85 px-2 py-1 text-xs text-white"><Camera size={13} aria-hidden="true" />{vehicle.images.length}</span>}
    </Link>
    <div className="p-5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">{vehicle.isFeatured ? 'Featured vehicle' : 'Vehicle for sale'}</p>
      <h3 className="mt-1.5 line-clamp-2 min-h-11 text-base font-bold leading-snug text-brand-navy"><Link href={detail} className="hover:text-brand-blue">{title}</Link></h3>
      <div className="mt-2 flex min-h-5 flex-wrap gap-x-3 gap-y-1 text-xs text-site-muted">
        {vehicle.mileage != null && <span className="inline-flex items-center gap-1"><Gauge size={13} />{vehicle.mileage.toLocaleString()} km</span>}
        {vehicle.transmission && <span className="truncate">{vehicle.transmission}</span>}
        {vehicle.location && <span className="inline-flex items-center gap-1 truncate"><MapPin size={13} />{vehicle.location}</span>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2 border-t border-site-line pt-3">
        <div className="min-w-0"><span className="text-[11px] text-site-muted">Asking price</span><p className="mt-0.5 break-words text-lg font-extrabold leading-tight text-brand-navy">{formatPublicPrice(vehicle.price, vehicle.currency)}</p></div>
        <div className="flex shrink-0 gap-1.5">
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Chat on WhatsApp about ${title}`} title="Chat on WhatsApp" className="inline-flex size-10 items-center justify-center rounded-lg bg-[#19c660] text-white hover:bg-[#139f4c]"><MessageCircle size={18} /></a>}
          <Link href={detail} aria-label={`View details for ${title}`} title="View details" className="inline-flex size-10 items-center justify-center rounded-lg bg-brand-blue text-white hover:bg-brand-navy"><ArrowUpRight size={18} /></Link>
        </div>
      </div>
    </div>
  </article>;
}
