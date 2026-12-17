# Customer Google sign-up and sign-in

## Implementation

Both customer account screens render the official Google Identity Services Continue with Google button above the email form when NEXT_PUBLIC_GOOGLE_CLIENT_ID is configured. Email-code access remains available. Google users may finish missing phone details in account settings before submitting imports.

POST /api/v1/customer/auth/google accepts only { credential: string }. The API rate-limits attempts and verifies RS256 signature against Google's fixed HTTPS JWKS endpoint, audience, issuer, expiry, issued-at and verified email. Invalid credentials do not create sessions. Google is accepted as authoritative for Gmail and verified Workspace addresses; other Google account emails must use the email-code flow.

Verified Google and email-code authentication reuse the existing verified-email account/session path. Existing profiles are preserved; new accounts get Google's name and no invented phone. Legacy guest requests are claimed only by verified email. Sessions retain existing seven-day expiry and hashed-token storage. Credentials are not logged.

## Configuration

Create a Google Cloud OAuth client of type Web application. Set authorized JavaScript origins to http://localhost:3000 and each actual HTTPS website origin. Configure the consent screen, audience/test users and production publishing as appropriate.

- API environment: GOOGLE_CLIENT_ID
- Web environment: NEXT_PUBLIC_GOOGLE_CLIENT_ID (same client ID)

Restart the API and rebuild/restart the web app after configuration. No client secret is required for the GIS ID-token popup flow. No redirect callback URI is used. Client IDs are public configuration, not API secrets. The Google option stays hidden without web configuration; API rejects Google authentication without server configuration.

Reference: https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
Button: https://developers.google.com/identity/gsi/web/reference/js-reference

## Verification

Token tests cover valid signatures, wrong audience, expiry, wrong issuer and tampered payloads. Live Google consent, authorized-origin configuration and a real account round-trip require configured client IDs and remain pending. Do not claim Google sign-in is live before these checks.
