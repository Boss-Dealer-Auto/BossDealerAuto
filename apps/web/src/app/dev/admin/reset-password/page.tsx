"use client";
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthLayout, authInput } from '@/components/admin/auth-layout';
import { authPost } from '@/lib/admin-mfa';

export default function ResetRequest() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try { await authPost('auth/password-reset/request', { email }); setSent(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit request.'); }
    finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="Account recovery" title="Reset your password" description="Enter your staff email to request a one-time reset link.">
    {sent ? <div role="status" className="mt-8 rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">If an active account exists, reset instructions will be emailed. Check your inbox and spam folder.</div> : <form onSubmit={submit} className="mt-8 space-y-5">{error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</p>}<label className="block text-sm font-semibold">Work email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className={authInput} /></label><button disabled={busy} className="h-12 w-full rounded-lg bg-brand-blue px-5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Sending…' : 'Send reset link'}</button></form>}
    <Link href="/dev/admin/login" className="mt-6 inline-block text-sm font-semibold text-brand-blue">Back to sign in</Link>
  </AuthLayout>;
}
