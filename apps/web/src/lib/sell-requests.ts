import { adminRequest } from '@/lib/admin-foundation';

export const sellStatuses = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'INSPECTION_REQUIRED',
  'OFFER_MADE',
  'ACCEPTED',
  'REJECTED',
  'COMPLETED',
] as const;
export type SellStatus = (typeof sellStatuses)[number];
export type SellRequest = {
  ownerId: string | null;
  owner: { id: string; fullName: string } | null;
  updatedAt: string;
  id: string;
  reference: string;
  sellerName: string;
  sellerPhone: string;
  sellerEmail: string | null;
  sellerLocation: string | null;
  make: string;
  model: string;
  trim: string | null;
  year: number;
  mileage: number | null;
  transmission: string | null;
  fuelType: string | null;
  colour: string | null;
  condition: string | null;
  isRegisteredOwner: boolean;
  ownerRelationship: string | null;
  expectedPrice: string | null;
  offerPrice: string | null;
  description: string | null;
  status: SellStatus;
  createdAt: string;
  images?: { id: string; url: string }[];
  documents?: { documentTypeId: string; isAvailable: boolean; documentType: { label: string } }[];
  history?: {
    id: string;
    kind: string;
    fromStatus: SellStatus | null;
    toStatus: SellStatus | null;
    note: string;
    createdAt: string;
    actor: { fullName: string } | null;
  }[];
};
export type SellList = { items: SellRequest[]; total: number; page: number; pageSize: number };
export type SellSummary = { total: number; counts: Record<SellStatus, number> };
export const sellRequest = <T>(path = '', options: RequestInit = {}) =>
  adminRequest<T>(`admin/sell-requests${path}`, options);
