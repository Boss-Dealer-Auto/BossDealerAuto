export type VehicleStatus = 'DRAFT' | 'AVAILABLE' | 'RESERVED' | 'SOLD' | 'ARCHIVED';
export type VehicleImage = { id: string; url: string; cloudinaryPublicId: string; sortOrder: number };
export type Vehicle = {
  id: string; slug: string; make: string; model: string; trim: string | null; year: number;
  price: string; currency: string; mileage: number | null; condition: string | null;
  transmission: string | null; fuelType: string | null; engine: string | null;
  colour: string | null; vin: string | null; location: string | null; description: string | null;
  features: string[] | null; featureGroups: Record<string, string[]> | null; videoUrl: string | null; videoPublicId: string | null; isFeatured: boolean; status: VehicleStatus; isPublished: boolean;
  images: VehicleImage[]; createdAt: string; updatedAt: string;
};
export type VehicleList = { items: Vehicle[]; total: number; page: number; pageSize: number };
export type VehicleSummary = { total: number; counts: Record<VehicleStatus, number> };
const key = 'boss-dealer-staff-session';
export const getStaffToken = () => typeof window === 'undefined' ? '' : sessionStorage.getItem(key) || '';
export const setStaffToken = (token: string) => { if (token) sessionStorage.setItem(key, token.trim()); else sessionStorage.removeItem(key); };

export async function inventoryRequest<T>(path = '', options: RequestInit = {}): Promise<T> {
  const token = getStaffToken();
  if (!token) throw new Error('Enter a staff session token to access inventory.');
  const response = await fetch(`/api/inventory${path}`, {
    ...options, cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined' && getStaffToken() === token) window.dispatchEvent(new CustomEvent('staff-session-expired', { detail: token }));
    let message = `Inventory request failed (${response.status}).`;
    try { const error = await response.json(); message = Array.isArray(error.message) ? error.message.join(', ') : error.message || message; } catch { /* preserve HTTP error */ }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}
