"use client";
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { AuthLayout, authInput } from '@/components/admin/auth-layout';
import { setStaffToken } from '@/lib/admin-foundation';
import { authPost, clearChallenge, destination, readChallenge, type AdminSession } from '@/lib/admin-mfa';

export default function Page() {
  const router = useRouter();
  const [method, setMethod] = useState<'EMAIL' | 'TOTP' | null>(null);
  const [recovery, setRecovery] = useState(false); const [code, setCode] = useState('');
  const [sent, setSent] = useState(false); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { const challenge = readChallenge(); if (!challenge || challenge.state !== 'MFA_REQUIRED') router.replace('/dev/admin/login'); else queueMicrotask(() => { setMethod(challenge.method === 'EMAIL' ? 'EMAIL' : 'TOTP'); setSent(Boolean(challenge.emailSent)); }); }, [router]);
  async function sendEmail() {
    const challenge = readChallenge(); if (!challenge) { router.replace('/dev/admin/login'); return; }
    setBusy(true); setError('');
    try { await authPost('auth/mfa/email/send', { challenge: challenge.challenge }); setSent(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not send the email code.'); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const challenge = readChallenge(); if (!challenge || challenge.state !== 'MFA_REQUIRED') { router.replace('/dev/admin/login'); return; }
    setBusy(true); setError('');
    try {
      const route = recovery ? 'auth/mfa/recovery/verify' : method === 'EMAIL' ? 'auth/mfa/email/verify' : 'auth/mfa/verify';
      const session = await authPost<AdminSession>(route, { challenge: challenge.challenge, code: code.trim() });
      if (!session.token || !session.user?.roles) throw new Error('The server did not return a complete staff session.');
      clearChallenge(); setStaffToken(session.token); router.replace(destination(session));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Verification failed.'); }
    finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="Step 2 of 2 · Account security" title="Verify it's you" description={method === 'EMAIL' ? 'Use the one-time code sent to your work email.' : 'Enter the code from your authenticator app to continue.'}>
    <div className="mt-8 flex items-center gap-3 rounded-xl border border-blue-100 bg-[#f0f3ff] p-4 text-sm text-brand-navy"><ShieldCheck className="shrink-0 text-brand-blue" size={20} /><span>Your workspace opens after this security check is complete.</span></div>
    {method === 'EMAIL' && !recovery && <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4 text-sm"><p>{sent ? 'Check your work email for a six-digit code. It expires in five minutes.' : 'Request a six-digit code for this sign-in.'}</p><button disabled={busy} type="button" onClick={() => void sendEmail()} className="mt-3 font-bold text-brand-blue disabled:opacity-50">{sent ? 'Send another code' : 'Send email code'}</button></div>}
    {method && <form onSubmit={submit} className="mt-7">{error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}<label htmlFor="admin-mfa-code" className="text-sm font-semibold text-brand-navy">{recovery ? 'Recovery code' : method === 'EMAIL' ? 'Code from your email' : 'Code from Google Authenticator'}</label><input required id="admin-mfa-code" value={code} onChange={event => setCode(recovery ? event.target.value : event.target.value.replace(/\D/g, '').slice(0, 6))} type="text" inputMode={recovery ? 'text' : 'numeric'} autoComplete="one-time-code" placeholder={recovery ? 'Enter a saved recovery code' : '000000'} maxLength={recovery ? 32 : 6} minLength={recovery ? 1 : 6} className={`${authInput} text-center text-lg tracking-[.2em]`} /><p className="mt-2 text-xs text-slate-500">{recovery ? 'Each recovery code works once.' : method === 'EMAIL' ? 'Codes expire after five minutes.' : 'Open your authenticator app for the current code.'}</p><button disabled={busy || (!recovery && (code.length !== 6 || (method === 'EMAIL' && !sent)))} className="mt-7 flex h-12 w-full items-center justify-center rounded-lg bg-brand-blue px-5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Verifying…' : 'Verify and continue'}</button></form>}
    <button type="button" onClick={() => { setRecovery(value => !value); setCode(''); setError(''); }} className="mt-7 flex w-full items-center justify-center gap-2 text-sm font-bold text-brand-blue hover:underline"><KeyRound size={16} />{recovery ? `Use ${method === 'EMAIL' ? 'email' : 'authenticator'} code instead` : 'Use a recovery code'}</button><p className="mt-6 text-center text-sm text-slate-600">Lost access to your method and recovery codes? Contact your Super Admin. <Link href="/dev/admin/login" className="font-bold text-brand-blue hover:underline">Back to sign in</Link></p>
  </AuthLayout>;
}
