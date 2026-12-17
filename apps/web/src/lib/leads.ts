import { getStaffToken } from '@/lib/inventory';
export type LeadStatus = 'NEW' | 'CONTACTED' | 'NEGOTIATING' | 'WON' | 'LOST';
export type LeadVehicle = {
  id: string;
  slug: string;
  make: string;
  model: string;
  year: number;
  price: string;
  status: string;
  images: { url: string }[];
};
export type Lead = {
  ownerId: string | null;
  owner: { id: string; fullName: string } | null;
  updatedAt: string;
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  message: string | null;
  status: LeadStatus;
  createdAt: string;
  vehicle: LeadVehicle | null;
  vehicleId: string | null;
};
export type LeadActivity = {
  id: string;
  action: string;
  actorId: string;
  oldValues: unknown;
  newValues: unknown;
  createdAt: string;
};
export type LeadDetail = Lead & { activity: LeadActivity[] };
export type LeadList = { items: Lead[]; total: number; page: number; pageSize: number };
export type LeadSummary = { total: number; counts: Record<LeadStatus, number> };
export async function leadsRequest<T>(path = '', options: RequestInit = {}): Promise<T> {
  const token = getStaffToken();
  if (!token) throw new Error('Sign in or connect a staff session to view leads.');
  const response = await fetch(`/api/leads-admin${path}`, {
    ...options,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined' && getStaffToken() === token)
      window.dispatchEvent(new CustomEvent('staff-session-expired', { detail: token }));
    let message = `Leads request failed (${response.status}).`;
    try {
      const error = await response.json();
      message = Array.isArray(error.message) ? error.message.join(', ') : error.message || message;
    } catch {
      /* Keep status. */
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}
