import { getStaffToken, setStaffToken } from "@/lib/inventory";

export { getStaffToken, setStaffToken };
export type StaffAccount = { id: string; fullName: string; email: string; isActive: boolean; mfaMethod: 'EMAIL' | 'TOTP'; roles: { code: string; name: string }[]; permissions: string[]; lastSignInAt: string | null; createdAt: string };
export type StaffList = { items: StaffAccount[]; total: number; page: number; pageSize: number };
export type StaffSummary = { total: number; active: number; suspended: number; pendingInvitations: number };
export type StaffInvitation = { id: string; fullName: string; email: string; expiresAt: string; role: { code: string; name: string } };
export type StaffRole = { id: string; code: string; name: string; permissions: { permission: { code: string; description: string | null } }[] };
export type AuditEntry = { id: string; action: string; entityType: string; entityId: string; createdAt: string; actor: { fullName: string; email: string } | null };
export type AuditList = { items: AuditEntry[]; total: number; page: number; pageSize: number };
export class AdminRequestError extends Error { constructor(message: string, public status: number) { super(message); this.name = "AdminRequestError"; } }

export async function adminRequest<T>(path: string, options: RequestInit = {}, expireSessionOnUnauthorized = true): Promise<T> {
  const token = getStaffToken();
  if (!token) throw new Error("Connect a staff session to access admin records.");
  const response = await fetch(`/api/admin-foundation/${path.replace(/^\//, "")}`, { ...options, cache: "no-store", headers: { Authorization: `Bearer ${token}`, ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...options.headers } });
  if (!response.ok) {
    if (expireSessionOnUnauthorized && response.status === 401 && typeof window !== 'undefined' && getStaffToken() === token) window.dispatchEvent(new CustomEvent('staff-session-expired', { detail: token }));
    let message = `Request failed (${response.status}).`;
    try { const error = await response.json(); message = Array.isArray(error.message) ? error.message.join(", ") : error.message || message; } catch { /* Preserve HTTP status. */ }
    throw new AdminRequestError(message, response.status);
  }
  return response.json() as Promise<T>;
}
