"use client";
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthLayout, authInput } from '@/components/admin/auth-layout';
import { authPost } from '@/lib/admin-mfa';

export default function ConfirmReset() {
  const [token, setToken] = useState(''); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { const hashToken = new URLSearchParams(window.location.hash.slice(1)).get('token'); const queryToken = new URLSearchParams(window.location.search).get('token'); queueMicrotask(() => setToken(hashToken || queryToken || '')); if (hashToken || queryToken) window.history.replaceState(null, '', window.location.pathname); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true); setError('');
    try { await authPost('auth/password-reset/confirm', { token: token.trim(), newPassword: password }); setDone(true); setPassword(''); setConfirm(''); setToken(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not reset password.'); }
    finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="Account recovery" title={done ? 'Password updated' : 'Choose a new password'} description={done ? 'Sign in with your new password and complete MFA.' : 'Use the one-time reset code sent to your staff email.'}>
    {done ? <Link href="/dev/admin/login" className="mt-8 flex h-12 items-center justify-center rounded-lg bg-brand-blue text-sm font-bold text-white">Continue to sign in</Link> : <form onSubmit={submit} className="mt-8 space-y-5">{error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</p>}<label className="block text-sm font-semibold">Reset code<input required value={token} onChange={event => setToken(event.target.value)} autoComplete="off" className={authInput} /></label><label className="block text-sm font-semibold">New password<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className={authInput} /></label><label className="block text-sm font-semibold">Confirm password<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} className={authInput} /></label><button disabled={busy} className="h-12 w-full rounded-lg bg-brand-blue text-sm font-bold text-white disabled:opacity-50">{busy ? 'Updating…' : 'Reset password'}</button></form>}
    <Link href="/dev/admin/login" className="mt-6 inline-block text-sm font-semibold text-brand-blue">Back to sign in</Link>
  </AuthLayout>;
}
