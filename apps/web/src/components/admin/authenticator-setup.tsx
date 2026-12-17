"use client";

import { useMemo, useState } from 'react';
import { qrcodegen } from '@/lib/vendor/qrcodegen';

export type AuthenticatorEnrollment = { manualKey: string; otpauthUri: string };

export function AuthenticatorSetup({ manualKey, otpauthUri }: AuthenticatorEnrollment) {
  const [copied, setCopied] = useState(false);
  const qr = useMemo(() => {
    const code = qrcodegen.QrCode.encodeText(otpauthUri, qrcodegen.QrCode.Ecc.MEDIUM);
    const cells: string[] = [];
    for (let y = 0; y < code.size; y++) {
      for (let x = 0; x < code.size; x++) {
        if (code.getModule(x, y)) cells.push(`M${x + 4},${y + 4}h1v1h-1z`);
      }
    }
    return { size: code.size + 8, path: cells.join('') };
  }, [otpauthUri]);
  return <div className="mt-4 space-y-4 text-sm text-brand-navy">
    <p>Open Google Authenticator, tap <strong>+</strong>, then choose <strong>Scan a QR code</strong>.</p>
    <svg role="img" aria-label="Scan this QR code with Google Authenticator" viewBox={`0 0 ${qr.size} ${qr.size}`} width={280} height={280} shapeRendering="crispEdges" className="h-auto max-w-full rounded-lg border border-slate-200 bg-white">
      <rect width={qr.size} height={qr.size} fill="#fff" />
      <path d={qr.path} fill="#000" />
    </svg>
    <a href={otpauthUri} className="inline-flex rounded-lg border border-brand-blue px-4 py-2 font-semibold text-brand-blue">Open authenticator on this device</a>
    <details className="rounded-lg border border-slate-200 bg-white p-3">
      <summary className="cursor-pointer font-semibold">Can’t scan? Enter a setup key</summary>
      <p className="mt-3 text-xs text-slate-600">Choose Enter a setup key. Use your staff email as the account name and select Time based.</p>
      <code className="mt-3 block break-all font-mono">{manualKey}</code>
      <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(manualKey); setCopied(true); } catch { setCopied(false); } }} className="mt-3 font-semibold text-brand-blue">{copied ? 'Key copied' : 'Copy setup key'}</button>
    </details>
    <p className="text-xs text-slate-500">Keep this QR code and key private. Enter the six-digit code from the app below to finish setup.</p>
  </div>;
}
