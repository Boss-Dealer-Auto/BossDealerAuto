"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Mail, ShieldCheck } from "lucide-react";
import { GoogleAuth } from "@/components/customer/google-auth";
import { BrandLogo } from "@/components/shared/brand-logo";
import { customerRequest, CUSTOMER_TOKEN_KEY } from "@/lib/customer-account";

export function CustomerAuth({ mode }: { mode: "create" | "sign-in" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const verifying = Boolean(challengeId);
  const isCreating = mode === "create";
  const fieldStyle = "mt-2 block h-12 w-full rounded-xl border border-[#dce4f0] bg-white px-4 text-[15px] text-[#10213b] outline-none transition focus:border-[#004cff] focus:ring-4 focus:ring-[#004cff]/10";
  const labelStyle = "block text-[13px] font-semibold text-[#10213b]";

  function complete(token: string) {
    sessionStorage.setItem(CUSTOMER_TOKEN_KEY, token);
    const next = new URLSearchParams(window.location.search).get("next");
    const target = next && /^\/(?![\/\\])/.test(next) && !/[\\\x00-\x1f]/.test(next) ? next : "/account";
    router.replace(target); router.refresh();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (!challengeId) {
        const result = await customerRequest<{ challengeId: string }>("auth/start", {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), ...(isCreating ? { fullName: fullName.trim(), phone: phone.trim() } : {}) }),
        });
        setChallengeId(result.challengeId);
      } else {
        const result = await customerRequest<{ token: string }>("auth/verify", {
          method: "POST",
          body: JSON.stringify({ challengeId, code }),
        });
        complete(result.token);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not continue. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-white text-[#10213b] lg:grid lg:grid-cols-[minmax(360px,40%)_1fr]">
      <aside className="relative isolate overflow-hidden bg-[#021f4e] px-6 pb-7 pt-6 text-white sm:px-10 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:px-[clamp(2.5rem,5vw,6rem)] lg:py-10">
        <div className="pointer-events-none absolute -bottom-40 -right-36 -z-10 size-[480px] rounded-full border border-white/10 lg:size-[600px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 -z-10 size-[350px] rounded-full border border-white/10 lg:size-[460px]" />
        <div className="pointer-events-none absolute -bottom-6 -right-12 -z-10 size-[240px] rounded-full bg-[#004cff]/15 blur-3xl" />
        <Link href="/" aria-label="Boss Dealer Autos home" className="inline-flex rounded-lg bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc300]">
          <BrandLogo compact />
        </Link>
        <div className="mt-10 max-w-md lg:my-auto lg:py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#ffc300]/30 bg-[#ffc300]/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#ffc300]">
            <ShieldCheck size={14} aria-hidden="true" /> Your personal garage
          </span>
          <h1 className="mt-5 max-w-sm text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl lg:mt-7 lg:text-[clamp(2.5rem,3.7vw,4.25rem)]">
            Your car journey, <span className="text-[#ffc300]">all in one place.</span>
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/75 lg:mt-6 lg:text-base lg:leading-7">
            Keep track of vehicles you want to sell, cars you have asked about, and import requests from one account.
          </p>
          <div className="mt-8 hidden space-y-4 border-t border-white/15 pt-7 lg:block">
            {["See all your requests together", "Follow progress as your request moves", "Pick up where you left off"].map((item) => (
              <div className="flex items-center gap-3 text-sm text-white/90" key={item}>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#ffc300] text-[#021f4e]"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>
                {item}
              </div>
            ))}
          </div>
        </div>
        <p className="hidden text-xs text-white/50 lg:block">BOSS DEALER AUTOS · DRIVE ASSURED</p>
      </aside>

      <main className="flex min-h-[calc(100dvh-13rem)] flex-col px-5 pb-12 pt-6 sm:px-10 lg:min-h-dvh lg:px-[clamp(3rem,7vw,9rem)] lg:py-10">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#53627a] transition hover:text-[#004cff]">
            <ArrowLeft size={17} aria-hidden="true" /> Back to website
          </Link>
          <span className="hidden text-xs font-semibold uppercase tracking-[.15em] text-[#8492a9] sm:block">Customer access</span>
        </div>
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10 lg:py-14">
          <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-[#ecf1ff] text-[#004cff]">
            {verifying ? <Mail size={23} aria-hidden="true" /> : <ShieldCheck size={23} aria-hidden="true" />}
          </div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#004cff]">{verifying ? "One last step" : isCreating ? "Join Boss Dealer" : "Welcome back"}</p>
          <h2 className="mt-3 text-[clamp(1.9rem,3vw,2.6rem)] font-bold leading-tight tracking-tight">
            {verifying ? "Check your inbox" : isCreating ? "Create your account" : "Sign in to your account"}
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-[#53627a]">
            {verifying ? <>Enter the six-digit code we sent to <strong className="break-all font-semibold text-[#10213b]">{email}</strong>. It expires in 10 minutes.</> : isCreating ? "A few details and an email code are all you need to get started." : "Enter your email and we’ll send you a secure sign-in code."}
          </p>

          {!verifying && <GoogleAuth onSuccess={complete} />}
          <form onSubmit={submit} className="mt-8 space-y-5">
            {verifying ? (
              <label className={labelStyle} htmlFor="customer-code">
                Verification code
                <input id="customer-code" disabled={busy} required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} className={`${fieldStyle} text-center text-xl tracking-[.45em]`} placeholder="000000" autoFocus />
              </label>
            ) : (
              <>
                {isCreating && <>
                  <label className={labelStyle} htmlFor="customer-name">Full name<input id="customer-name" disabled={busy} minLength={2} maxLength={180} required autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={fieldStyle} placeholder="Your full name" /></label>
                  <label className={labelStyle} htmlFor="customer-phone">Phone number<input id="customer-phone" disabled={busy} maxLength={40} required type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={fieldStyle} placeholder="+234 800 000 0000" /></label>
                </>}
                <label className={labelStyle} htmlFor="customer-email">Email address<input id="customer-email" disabled={busy} maxLength={254} required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={fieldStyle} placeholder="you@example.com" /><span className="mt-2 block text-xs font-normal leading-5 text-[#697891]">We use this address to verify your account and keep your requests together.</span></label>
              </>
            )}
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">{error}</p>}
            <button disabled={busy} type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#004cff] px-5 text-sm font-bold text-white transition hover:bg-[#003acc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#004cff] disabled:cursor-wait disabled:opacity-60">
              {busy ? "Please wait…" : verifying ? "Verify and continue" : "Continue with email"}
              {!busy && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
          {verifying ? (
            <button type="button" disabled={busy} onClick={() => { setChallengeId(""); setCode(""); setError(""); }} className="mt-5 self-start text-sm font-semibold text-[#004cff] hover:underline">Use a different email or request a new code</button>
          ) : (
            <p className="mt-6 border-t border-[#e8edf5] pt-6 text-center text-sm text-[#53627a]">
              {isCreating ? "Already have an account?" : "New to Boss Dealer?"}{" "}
              <Link onClick={event => { const next = new URLSearchParams(window.location.search).get("next"); if (next) { event.preventDefault(); router.push(`${isCreating ? "/account/sign-in" : "/account/create"}?next=${encodeURIComponent(next)}`); } }} href={isCreating ? "/account/sign-in" : "/account/create"} className="font-bold text-[#004cff] hover:underline">{isCreating ? "Sign in" : "Create an account"}</Link>
            </p>
          )}
        </div>
        <p className="text-center text-xs text-[#8492a9]">Your email code is for this sign-in only. Never share it with anyone.</p>
      </main>
    </div>
  );
}
