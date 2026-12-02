# Admin authentication flow

Frontend routes live under `/dev/admin/`. The API uses `/api/v1/`; the web rewrite proxies `/api/admin-foundation/` to it.

| Step | Frontend | Backend | Result |
| --- | --- | --- | --- |
| Invitation | `/dev/admin/staff/invite` | `POST /admin/staff/invitations` | Requires configured email. Sends a 48-hour link to staff email. Token is not returned to the admin. Failed delivery revokes the generated invitation and returns 503. |
| Account creation | `/dev/admin/accept-invitation` | `POST /auth/accept-invitation` | Link fragment fills one-time token and is removed from browser history; staff creates password. |
| Password sign-in | `/dev/admin/login` | `POST /auth/login` | Returns a five-minute `MFA_SETUP_REQUIRED` or `MFA_REQUIRED` challenge, never a full session. |
| MFA enrollment | `/dev/admin/mfa/setup` | TOTP: `POST /auth/mfa/setup/start`, `/auth/mfa/setup/confirm`; email: `POST /auth/mfa/email/send`, `/auth/mfa/email/setup/confirm` | Staff chooses Google Authenticator or email, confirms a code, saves recovery codes shown once, then signs in again. A pending authenticator key is reused on reload. |
| MFA sign-in | `/dev/admin/mfa` | `POST /auth/mfa/verify`, `/auth/mfa/email/send` + `/auth/mfa/email/verify`, or `/auth/mfa/recovery/verify` | Only the enrolled method or a one-time recovery code exchanges the short-lived challenge for a 12-hour staff session. |
| Password reset | `/dev/admin/reset-password` | `POST /auth/password-reset/request`, `/auth/password-reset/confirm` | Sends a 30-minute link when email is configured. Completing reset revokes sessions and still requires MFA. |
| Session | Admin screens | `GET /auth/me`, `POST /auth/logout` | API validates the session and permissions; logout revokes the session. |
| Method change | `/dev/admin/security` | `POST /auth/security/mfa/method/start`, `/auth/security/mfa/method/confirm` | Requires password and a fresh code from the current method. The new method must be confirmed before all sessions and old recovery codes are revoked. New recovery codes are shown once. Email users request a security proof with `/auth/security/email/send`. |

Set `RESEND_API_KEY`, `ADMIN_MAIL_FROM` (a verified sender) and `FRONTEND_URL` for invitation, password-reset, and email MFA delivery. Email MFA enrollment and sending return 503 when mail is not configured or delivery fails. Codes are six digits, expire after five minutes, and have attempt and send rate limits. Configure a production frontend URL before production invitations; current links intentionally target the `/dev/admin/` screens.

Staff emails use the shared Boss Dealer Autos HTML layout and a plain-text fallback for invitation, reset and verification messages. The legacy `ADMIN_MFA_CONSOLE_OTP` switch is ignored; codes are never printed to the API console. Restart the API after updating environment settings. Resend requires a verified sending domain/address for `ADMIN_MAIL_FROM`; delivery to an inbox must be confirmed with the provider before relying on email MFA.

Apply the `20261125120000_admin_email_mfa` migration and regenerate Prisma before running this version of the API. Existing enrolled staff retain Google Authenticator as their method. Do not run an older API version against the new email method; older session checks require a TOTP secret.

The development frontend stores a completed bearer session and the pending MFA challenge in tab-scoped `sessionStorage`; a challenge cannot access protected endpoints. Before production, move the full session to a secure HttpOnly cookie with CSRF protection and server-side route guards. The role preview selector is not an authorization mechanism.
