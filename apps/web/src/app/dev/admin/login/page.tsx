"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowRight, AlertCircle } from "lucide-react";
import { AuthLayout, authInput } from "@/components/admin/auth-layout";
import { setStaffToken } from "@/lib/admin-foundation";
import { authPost, clearChallenge, saveChallenge, type LoginChallenge } from "@/lib/admin-mfa";

export default function Page() {
  const router = useRouter();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [showPassword, setShowPassword] = useState(false); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(window.location.search).get('expired') === '1') queueMicrotask(() => setError('Your session has expired. Please sign in again.')); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      clearChallenge(); setStaffToken("");
      const result = await authPost<LoginChallenge>("auth/login", { email, password });
      if (!result.challenge || !["MFA_REQUIRED", "MFA_SETUP_REQUIRED"].includes(result.state)) throw new Error("Sign-in could not continue securely. Please try again.");
      saveChallenge(result);
      router.push(result.state === "MFA_SETUP_REQUIRED" ? "/dev/admin/mfa/setup" : "/dev/admin/mfa");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not sign in. Please try again."); } finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="Admin access" title="Welcome back" description="Sign in with your staff account to continue to the Boss Dealer workspace."><form onSubmit={submit} className="mt-9 space-y-5">
    {error && <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>}
    <label className="block text-sm font-semibold text-brand-navy">Work email<input required type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@bossdealer.com" className={authInput} /></label>
    <label className="block text-sm font-semibold text-brand-navy">Password<span className="relative block"><input required type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" className={`${authInput} pr-12`} /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute bottom-0 right-1 flex h-12 w-11 items-center justify-center rounded-lg text-slate-500 focus-visible:outline-2 focus-visible:outline-brand-blue">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
    <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-blue px-5 text-sm font-bold text-white transition hover:bg-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-wait disabled:opacity-60">{busy ? "Signing in…" : "Sign in"}{!busy && <ArrowRight size={17} />}</button>
    <p className="text-center text-sm text-slate-600">New to the team? <Link href="/dev/admin/accept-invitation" className="font-bold text-brand-blue hover:underline">Accept your invitation</Link></p>
    <div className="rounded-lg bg-[#f0f3ff] p-4 text-xs leading-5 text-slate-600"><Link href="/dev/admin/reset-password" className="font-semibold text-brand-blue hover:underline">Forgot your password?</Link> If you lost access to your authenticator and recovery codes, contact your Super Admin.</div>
  </form></AuthLayout>;
}
