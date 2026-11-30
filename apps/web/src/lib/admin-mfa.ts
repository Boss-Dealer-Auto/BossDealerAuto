export type LoginChallenge = { challenge: string; state: "MFA_SETUP_REQUIRED" | "MFA_REQUIRED"; method: "EMAIL" | "TOTP" | null; emailSent?: boolean; expiresAt: string };
export type AdminSession = { token: string; user: { roles: { code: string }[]; permissions: string[] } };
const key = "boss-dealer-mfa-challenge";

export function saveChallenge(value: LoginChallenge) { sessionStorage.setItem(key, JSON.stringify(value)); }
export function readChallenge(): LoginChallenge | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || "null") as LoginChallenge | null;
    if (!value || !value.challenge || !["MFA_SETUP_REQUIRED", "MFA_REQUIRED"].includes(value.state) || new Date(value.expiresAt).getTime() <= Date.now()) { clearChallenge(); return null; }
    return value;
  } catch { clearChallenge(); return null; }
}
export function clearChallenge() { sessionStorage.removeItem(key); }
export async function authPost<T>(path: string, body: object): Promise<T> {
  const response = await fetch(`/api/admin-foundation/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(response.status === 401 ? "The code or sign-in challenge is invalid or expired. Please try again." : Array.isArray(result.message) ? result.message.join(", ") : result.message || "The request could not be completed.");
  return result as T;
}
export function destination(session: AdminSession) {
  const roles = session.user.roles.map(role => role.code);
  return roles.includes("super_admin") ? "/dev/admin/super-admin" : roles.includes("sales_admin_staff") ? "/dev/admin/sales" : roles.includes("content_admin") ? "/dev/admin/content" : "/dev/admin/access-denied";
}
