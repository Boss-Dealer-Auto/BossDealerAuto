"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { AuthLayout, authInput } from "@/components/admin/auth-layout";

export default function Page() {
  const [token, setToken] = useState(""); const [password, setPassword] = useState(""); const [confirmPassword, setConfirmPassword] = useState(""); const [showPassword, setShowPassword] = useState(false); const [error, setError] = useState(""); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { const value = new URLSearchParams(window.location.hash.slice(1)).get("token"); if (value) { setToken(value); window.history.replaceState(null, "", window.location.pathname); } }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (password !== confirmPassword) { setError("The passwords do not match."); return; }
    setBusy(true); setError("");
    try { const response = await fetch("/api/admin-foundation/auth/accept-invitation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.trim(), password }) }); const result = await response.json(); if (!response.ok) throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message || "Could not accept this invitation."); setDone(true); setToken(""); setPassword(""); setConfirmPassword(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not accept this invitation."); } finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="First-time access" title={done ? "Your account is ready" : "Join the team"} description={done ? "Your staff account has been created. Sign in to enter your assigned workspace." : "Use the one-time invitation code from your Super Admin and create your password."}>{done ? <div className="mt-9 space-y-6"><div role="status" className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800"><CheckCircle2 size={22} className="shrink-0" />Invitation accepted successfully.</div><Link href="/dev/admin/login" className="flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-blue text-sm font-bold text-white">Continue to sign in <ArrowRight size={17} /></Link></div> : <form onSubmit={submit} className="mt-9 space-y-5">
    {error && <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>}
    <label className="block text-sm font-semibold text-brand-navy">Invitation code<input required value={token} onChange={event => setToken(event.target.value)} autoComplete="off" placeholder="Paste your invitation code" className={authInput} /></label>
    <label className="block text-sm font-semibold text-brand-navy">Create password<span className="relative block"><input required minLength={12} maxLength={128} type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 12 characters" className={`${authInput} pr-12`} /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute bottom-0 right-1 flex h-12 w-11 items-center justify-center rounded-lg text-slate-500">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
    <label className="block text-sm font-semibold text-brand-navy">Confirm password<input required type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" className={authInput} /></label>
    <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-blue text-sm font-bold text-white transition hover:bg-brand-navy disabled:opacity-60">{busy ? "Creating account…" : "Create account"}{!busy && <ArrowRight size={17} />}</button>
    <p className="text-center text-sm text-slate-600">Already have an account? <Link href="/dev/admin/login" className="font-bold text-brand-blue hover:underline">Sign in</Link></p>
    <p className="rounded-lg bg-[#f0f3ff] p-4 text-xs leading-5 text-slate-600">Invitations expire after 48 hours and can be used only once. Ask your Super Admin for a new invitation if yours has expired.</p>
  </form>}</AuthLayout>;
}
