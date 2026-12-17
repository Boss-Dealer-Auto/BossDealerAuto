export type PublicVehicle = {
  id: string; slug: string; make: string; model: string; trim: string | null; year: number;
  price: string; currency: string; mileage: number | null; condition: string | null;
  transmission: string | null; fuelType: string | null; engine: string | null;
  colour: string | null; location: string | null; description: string | null;
  features: string[] | null; featureGroups: Record<string, string[]> | null; videoUrl: string | null; isFeatured: boolean; status: 'AVAILABLE'; images: { id: string; url: string; sortOrder: number }[];
};
export type PublicVehicleList = { items: PublicVehicle[]; total: number; page: number; pageSize: number };
export type PublicContact = { contactPhone: string | null };
export function whatsappVehicleUrl(phone: string | null, vehicle: PublicVehicle) {
  if (!phone) return null;
  const raw = phone.replace(/\D/g, '');
  const digits = raw.startsWith('0') && raw.length === 11 ? `234${raw.slice(1)}` : raw;
  if (digits.length < 10 || digits.length > 15 || digits.startsWith('0')) return null;
  const title = `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.trim ? ` ${vehicle.trim}` : ''}`;
  const message = `Hello Boss Dealer Autos, I'm interested in the ${title}: ${typeof window === 'undefined' ? `/vehicles/${vehicle.slug}` : `${window.location.origin}/vehicles/${encodeURIComponent(vehicle.slug)}`}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
export function formatPublicPrice(value: string, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value));
}
export async function publicRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/public/${path.replace(/^\//, '')}`, { cache: 'no-store', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  if (!response.ok) {
    let message = response.status === 404 ? 'This vehicle is no longer available.' : `Request failed (${response.status}).`;
    try { const payload = await response.json(); if (typeof payload.message === 'string') message = payload.message; } catch { /* Preserve the HTTP error. */ }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}
