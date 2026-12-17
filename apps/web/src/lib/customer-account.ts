export const CUSTOMER_TOKEN_KEY = 'boss-dealer-customer-token';
export class CustomerRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'CustomerRequestError'; }
}
export function customerToken() { return typeof window === 'undefined' ? null : sessionStorage.getItem(CUSTOMER_TOKEN_KEY); }
export function customerHeaders(): Record<string, string> { const token = customerToken(); return token ? { Authorization: `Bearer ${token}` } : {}; }
export async function customerRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/public/customer/${path}`, { cache: 'no-store', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...customerHeaders(), ...options.headers } });
  if (!response.ok) { const payload = await response.json().catch(() => ({})); throw new CustomerRequestError(typeof payload.message === 'string' ? payload.message : `Request failed (${response.status})`, response.status); }
  return response.json() as Promise<T>;
}
