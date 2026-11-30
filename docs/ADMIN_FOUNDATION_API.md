# Boss Dealer Autos admin authentication

Base path `/api/v1`; interactive contract `/api/docs`. All request bodies are JSON. The full session token goes in `Authorization: Bearer <token>`. A login challenge is **not** a bearer token and cannot access `/auth/me` or any admin business endpoint. The API checks live roles and permissions on each protected request. Roles remain `super_admin`, `sales_admin_staff`, and `content_admin`.

## Login and enrollment

| Method | Endpoint | Request | Response |
| --- | --- | --- | --- |
| POST | `/auth/accept-invitation` | `{ "token": "<one-time invitation>", "password": "<12+ characters>" }` | `{ id, fullName, email }`; no session. |
| POST | `/auth/login` | `{ "email": "admin@example.com", "password": "..." }` | `{ challenge, state: "MFA_SETUP_REQUIRED" or "MFA_REQUIRED", expiresAt }`. |
| POST | `/auth/mfa/setup/start` | `{ "challenge": "..." }` | `{ otpauthUri, manualKey }`; render `otpauthUri` as a QR in the frontend. |
| POST | `/auth/mfa/setup/confirm` | `{ "challenge": "...", "code": "123456" }` | `{ enrolled: true, recoveryCodes: [10 codes] }`; display and save once, then sign in again. |
| POST | `/auth/mfa/verify` | `{ "challenge": "...", "code": "123456" }` | `{ token, tokenType: "Bearer", expiresAt, user: { id, fullName, email, roles, permissions } }`. |
| POST | `/auth/mfa/recovery/verify` | `{ "challenge": "...", "code": "<saved recovery code>" }` | Same full session response; consumes the recovery code once. |

Challenges expire after five minutes, permit at most five invalid codes, and are consumed once. TOTP uses 30-second SHA1 six-digit codes with a one-step clock tolerance. A used time step cannot be reused for the same account. Enrollment pending secrets and active secrets are separately AES-256-GCM encrypted. Recovery codes are hashed and stored separately. Account and IP rate limits use atomic fixed-window counters in `admin_rate_buckets`.

After invitation acceptance or for any existing staff account without MFA, login returns `MFA_SETUP_REQUIRED`. Existing password-only sessions are revoked by the migration, and the session guard rejects any session predating MFA enrollment. Bootstrapped Super Admin accounts follow the same setup flow, with no MFA bypass.

Frontend flow: `/dev/admin/login` posts credentials and retains the challenge only until navigation to `/dev/admin/mfa/setup` or `/dev/admin/mfa`. Setup confirms and returns to login; MFA verify stores **only the full session token** for calls to `/auth/me` and business endpoints. Both screens are currently design previews and require frontend integration.

## Sessions and account security

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/auth/me` | Current roles and effective permissions. |
| POST | `/auth/logout` | Revoke current session. |
| POST | `/auth/logout-all` | Revoke every session. |
| GET | `/auth/sessions` | List active sessions (`id`, `createdAt`, `expiresAt`, `current`). |
| DELETE | `/auth/sessions/:id` | Revoke one of your sessions. |
| POST | `/auth/security/password` | `{ password, code, newPassword }`: current password and fresh TOTP proof; revokes other sessions. |
| POST | `/auth/security/mfa/rotate/start` | `{ password, code }`: current password and fresh TOTP proof; returns new `otpauthUri`, `manualKey`. |
| POST | `/auth/security/mfa/rotate/confirm` | `{ code }`: confirm the pending authenticator within ten minutes, revoke sessions, replace recovery codes; display once and sign in again. |
| POST | `/auth/security/recovery-codes/rotate` | `{ password, code }`: current password and fresh TOTP proof; replaces codes and revokes other sessions. |

All protected sessions expire after 12 hours. Session hashes, never bearer token plaintext, are stored. Suspended and deleted staff cannot access endpoints. Role or suspension changes revoke sessions.

## Recovery

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/password-reset/request` | `{ email }`: generic response regardless of account existence. |
| POST | `/auth/password-reset/confirm` | `{ token, newPassword }`: single-use 30-minute reset, revokes all sessions and challenges; subsequent login still requires MFA. |
| POST | `/admin/staff/:id/mfa-reset` | `{ reason }`: Super Admin with an MFA-backed session issued in the last ten minutes; cannot approve own reset or reset the last active Super Admin. Revokes affected sessions and forces MFA enrollment on next login. |

Password reset delivery is **disabled until a real email provider is wired to `PasswordMailService`**. While disabled, requests return the generic response without creating a token. No reset token is returned by the API. MFA-assisted reset requires staff identity verification outside the API; record the reason before applying it.

## Staff administration

The existing routes remain: `GET /admin/roles`, `GET /admin/staff`, `GET /admin/staff/summary`, `GET /admin/staff/:id`, `PATCH /admin/staff/:id`, `GET/POST /admin/staff/invitations`, `DELETE /admin/staff/invitations/:id`, and `GET /admin/audit-logs`. An authorized Super Admin receives an invitation token once at creation until secure email delivery is integrated; the directory never returns it.

## Deployment and first account

1. Back up the database. Apply migrations in order with `pnpm run db:migrate` from `apps/api`; this revokes existing sessions. The project command explicitly invokes its cached Prisma 7 CLI because the currently installed default CLI is Prisma 8.
2. Seed the existing roles with `pnpm run db:seed`.
3. Set `ADMIN_MFA_ENCRYPTION_KEY` to 32 cryptographically random bytes encoded as 64 hexadecimal characters. Use the same secret on all instances; keep it outside source control and back it up securely. A local key was generated in the ignored `apps/api/.env` for development.
4. For the very first Super Admin, run `pnpm run db:bootstrap-admin -- --email <address> --name <name>` from Command Prompt or PowerShell. The command prompts for a password without echoing it. It refuses to create another account if a Super Admin exists. It does **not** grant MFA access: the account must enroll at first login. Environment variables remain available for noninteractive provisioning.
5. Configure a transactional email adapter for `PasswordMailService` to enable password reset delivery. Until configured, the endpoint fails closed with a generic response.
6. Periodically delete old `admin_rate_buckets` (and legacy `admin_rate_events`), expired challenges, and expired reset records after the operational retention window. Ensure database time is accurate for TOTP.

Migration and bootstrap were **not applied** in this workspace because the configured Supabase database returned `P1001` (unreachable). No usable admin account was created. Do not distribute a password or MFA key in source control or logs.

