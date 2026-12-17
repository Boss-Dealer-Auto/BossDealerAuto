import { Suspense, type ReactNode } from "react";
import { PublicShell } from "@/components/layout/public-shell";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div role="status" className="min-h-screen bg-site-canvas px-6 py-20 text-center text-sm text-site-muted">Loading page...</div>}><PublicShell>{children}</PublicShell></Suspense>;
}
