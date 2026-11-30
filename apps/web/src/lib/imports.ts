import { adminRequest } from "@/lib/admin-foundation";

export const importStages = ["SUBMITTED", "UNDER_REVIEW", "SOURCING", "VEHICLE_FOUND", "CUSTOMER_APPROVAL", "PAYMENT_PURCHASE", "SHIPPING", "CLEARING", "READY_FOR_COLLECTION", "DELIVERED"] as const;
export type ImportStatus = typeof importStages[number];
export type ImportStaff = { id: string; fullName: string; email: string };
export type ImportAssignment = { id: string; createdAt: string; note: string; fromUser: ImportStaff | null; toUser: ImportStaff; assignedBy: ImportStaff | null };
export type ImportRequest = { id: string; reference: string; customerName: string; phone: string; email: string | null; location: string | null; preferredMake: string; preferredModel: string | null; yearMin: number | null; yearMax: number | null; condition: string | null; budgetMin: string | null; budgetMax: string | null; currency: string; preferredColour: string | null; preferredCountry: string | null; notes: string | null; status: ImportStatus; createdAt: string; assignedToId: string | null; assignedTo?: ImportStaff | null; assignments?: ImportAssignment[]; history?: { id: string; fromStatus: ImportStatus | null; toStatus: ImportStatus; note: string | null; createdAt: string; changedBy: { fullName: string } | null }[] };
export type ImportList = { items: ImportRequest[]; total: number; page: number; pageSize: number };
export type ImportSummary = { total: number; counts: Record<ImportStatus, number> };
export const importsRequest = <T>(path = "", options: RequestInit = {}) => adminRequest<T>(`admin/import-requests${path}`, options);
