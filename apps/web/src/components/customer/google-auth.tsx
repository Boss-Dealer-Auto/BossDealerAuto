"use client";
import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { customerRequest } from "@/lib/customer-account";
type GoogleIdentity = { accounts: { id: { initialize: (options: { client_id: string; callback: (response: { credential: string }) => void; auto_select: boolean }) => void; renderButton: (element: HTMLElement, options: { theme: string; size: string; text: string; width: number }) => void } } };
export function GoogleAuth({ onSuccess }: { onSuccess: (token: string) => void }) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const container = useRef<HTMLDivElement>(null);
  const success = useRef(onSuccess);
  const inFlight = useRef(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { success.current = onSuccess; }, [onSuccess]);
  useEffect(() => {
    const google = (window as Window & { google?: GoogleIdentity }).google;
    if (!ready || !clientId || !google || !container.current) return;
    google.accounts.id.initialize({ client_id: clientId, auto_select: false, callback: response => {
      if (inFlight.current) return;
      inFlight.current = true; setBusy(true); setError("");
      void customerRequest<{ token: string }>("auth/google", { method: "POST", body: JSON.stringify({ credential: response.credential }) }).then(result => success.current(result.token)).catch(cause => setError(cause instanceof Error ? cause.message : "Google sign-in failed. Try email instead.")).finally(() => { inFlight.current = false; setBusy(false); });
    } });
    google.accounts.id.renderButton(container.current, { theme: "outline", size: "large", text: "continue_with", width: Math.min(400, container.current.clientWidth || 300) });
  }, [ready, clientId]);
  if (!clientId) return null;
  return <div className="mt-6"><Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} onError={() => setError("Google could not load. Continue with email below.")} /><div ref={container} aria-busy={busy} className={busy ? "pointer-events-none opacity-60" : ""} />{busy && <p role="status" className="mt-2 text-sm text-site-muted">Signing in with Google...</p>}{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<div className="mt-6 flex items-center gap-3 text-xs text-site-muted"><span className="h-px flex-1 bg-site-line"/>or continue with email<span className="h-px flex-1 bg-site-line"/></div></div>;
}
