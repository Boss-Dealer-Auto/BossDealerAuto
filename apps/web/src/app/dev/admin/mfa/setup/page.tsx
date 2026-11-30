"use client";
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthLayout, authInput } from '@/components/admin/auth-layout';
import { authPost, clearChallenge, readChallenge } from '@/lib/admin-mfa';

export default function Page() {
  const router = useRouter(); const [method, setMethod] = useState<'EMAIL' | 'TOTP' | null>(null);
  const [manualKey, setManualKey] = useState(''); const [sent, setSent] = useState(false);
  const [code, setCode] = useState(''); const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { const challenge = readChallenge(); if (!challenge || challenge.state !== 'MFA_SETUP_REQUIRED') router.replace('/dev/admin/login'); }, [router]);
  async function select(next: 'EMAIL' | 'TOTP') {
    const challenge = readChallenge(); if (!challenge) { router.replace('/dev/admin/login'); return; }
    setBusy(true); setError(''); setCode('');
    try {
      if (next === 'EMAIL') { await authPost('auth/mfa/email/send', { challenge: challenge.challenge }); setSent(true); }
      else { const result = await authPost<{ manualKey: string }>('auth/mfa/setup/start', { challenge: challenge.challenge }); setManualKey(result.manualKey); }
      setMethod(next);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start setup.'); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const challenge = readChallenge(); if (!challenge || !method) { router.replace('/dev/admin/login'); return; }
    setBusy(true); setError('');
    try {
      const path = method === 'EMAIL' ? 'auth/mfa/email/setup/confirm' : 'auth/mfa/setup/confirm';
      const result = await authPost<{ enrolled: boolean; recoveryCodes: string[] }>(path, { challenge: challenge.challenge, code });
      if (!result.enrolled || !Array.isArray(result.recoveryCodes)) throw new Error('Setup did not complete.');
      clearChallenge(); setManualKey(''); setCodes(result.recoveryCodes);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not confirm setup.'); }
    finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="First-time security setup" title={codes ? 'Save your recovery codes' : 'Protect your staff account'} description={codes ? 'Keep these codes safe. Each works once and they will not be shown again.' : 'Choose how you want to receive your sign-in code.'}>
    {codes ? <div className="mt-8"><div className="grid grid-cols-2 gap-2 rounded-xl border border-amber-200 bg-amber-50 p-5 font-mono text-sm text-brand-navy">{codes.map(item => <span key={item}>{item}</span>)}</div><p className="mt-4 text-xs text-slate-600">Save these now. Sign in again to complete the second step with your chosen method.</p><Link href="/dev/admin/login" className="mt-6 flex h-12 items-center justify-center rounded-lg bg-brand-blue text-sm font-bold text-white">I saved my codes · Sign in</Link></div> : <>
      {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-8 grid gap-3 sm:grid-cols-2"><button type="button" disabled={busy} onClick={() => void select('EMAIL')} className={`rounded-xl border p-4 text-left text-sm disabled:opacity-50 ${method === 'EMAIL' ? 'border-brand-blue bg-[#e8ecff]' : 'border-slate-200 bg-white'}`}><strong className="block text-brand-navy">Email code</strong><span className="mt-1 block text-slate-600">Receive a one-time code at your staff email.</span></button><button type="button" disabled={busy} onClick={() => void select('TOTP')} className={`rounded-xl border p-4 text-left text-sm disabled:opacity-50 ${method === 'TOTP' ? 'border-brand-blue bg-[#e8ecff]' : 'border-slate-200 bg-white'}`}><strong className="block text-brand-navy">Google Authenticator</strong><span className="mt-1 block text-slate-600">Get codes from an authenticator app.</span></button></div>
      {method === 'TOTP' && <div className="mt-5"><p className="text-sm text-slate-700">Add a new account in Google Authenticator using this setup key:</p><div className="mt-3 break-all rounded-lg border border-slate-200 bg-white p-4 font-mono text-sm text-brand-navy">{manualKey}</div><p className="mt-2 text-xs text-slate-500">Keep this key private.</p></div>}
      {method === 'EMAIL' && <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4 text-sm"><p>{sent ? 'Check your work email for a six-digit code. It expires in five minutes.' : 'Request a code to confirm your email.'}</p><button type="button" disabled={busy} onClick={() => void select('EMAIL')} className="mt-2 font-bold text-brand-blue disabled:opacity-50">Send another code</button></div>}
      {method && <form onSubmit={submit} className="mt-6"><label htmlFor="setup-code" className="text-sm font-semibold text-brand-navy">Enter the 6-digit {method === 'EMAIL' ? 'email' : 'authenticator'} code<input id="setup-code" required inputMode="numeric" autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" minLength={6} maxLength={6} className={`${authInput} text-center tracking-[.2em]`} /></label><button disabled={busy || code.length !== 6 || (method === 'EMAIL' && !sent)} className="mt-6 h-12 w-full rounded-lg bg-brand-blue text-sm font-bold text-white disabled:opacity-60">{busy ? 'Verifying…' : 'Enable two-factor authentication'}</button></form>}
      <p className="mt-6 text-center text-sm"><Link href="/dev/admin/login" className="font-bold text-brand-blue hover:underline">Back to sign in</Link></p>
    </>}
  </AuthLayout>;
}
