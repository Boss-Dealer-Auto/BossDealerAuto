"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, CheckCircle2, LockKeyhole, UserRound } from "lucide-react";
import { customerRequest, customerToken } from "@/lib/customer-account";

type Preferences = { sellingUpdates: boolean; importUpdates: boolean; enquiryUpdates: boolean; marketingEmails: boolean };
type Account = { id: string; fullName: string | null; phone: string | null; email: string; notifications: Preferences };
const choices: { key: keyof Preferences; title: string; description: string }[] = [
  { key: "sellingUpdates", title: "Selling requests", description: "Updates related to vehicles you submit for review." },
  { key: "importUpdates", title: "Import requests", description: "Updates about vehicles you ask us to source or import." },
  { key: "enquiryUpdates", title: "Vehicle enquiries", description: "Follow-ups about cars you enquire about." },
  { key: "marketingEmails", title: "News and offers", description: "Occasional product updates and offers. Off by default." },
];
const card = "rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-7";
const inputStyle = "mt-2 h-12 w-full rounded-xl border border-site-line bg-white px-4 text-sm text-brand-navy outline-none focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/20";

export default function AccountSettings() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState<"profile" | "notifications" | "security" | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [notificationMessage, setNotificationMessage] = useState("");
  const [securityMessage, setSecurityMessage] = useState("");

  useEffect(() => {
    if (!customerToken()) { router.replace("/account/sign-in?next=/account/settings"); return; }
    let active = true;
    customerRequest<Account>("me").then(result => {
      if (!active) return;
      setAccount(result); setName(result.fullName ?? ""); setPhone(result.phone ?? ""); setPrefs(result.notifications);
    }).catch(cause => { if (active) setLoadError(cause instanceof Error ? cause.message : "Could not load settings"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router, revision]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; if (name.trim().length < 2 || !phone.trim()) { setProfileMessage("Enter your name and phone number."); return; } setProfileMessage(""); setBusy("profile");
    try { const result = await customerRequest<Account>("profile", { method: "PATCH", body: JSON.stringify({ fullName: name.trim(), phone: phone.trim() }) }); setAccount(result); setName(result.fullName ?? ""); setPhone(result.phone ?? ""); setProfileMessage("Your details have been saved."); }
    catch (cause) { setProfileMessage(cause instanceof Error ? cause.message : "Could not save your details."); }
    finally { setBusy(null); }
  }
  async function saveNotifications(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!prefs || busy) return; setNotificationMessage(""); setBusy("notifications");
    try { const result = await customerRequest<Account>("notifications", { method: "PATCH", body: JSON.stringify(prefs) }); setPrefs(result.notifications); setNotificationMessage("Your preferences have been saved."); }
    catch (cause) { setNotificationMessage(cause instanceof Error ? cause.message : "Could not save preferences."); }
    finally { setBusy(null); }
  }
  async function signOutOthers() {
    if (busy) return;
    setSecurityMessage(""); setBusy("security");
    try { const result = await customerRequest<{ revoked: number }>("auth/logout-others", { method: "POST" }); setSecurityMessage(result.revoked ? `${result.revoked} other session${result.revoked === 1 ? "" : "s"} signed out.` : "No other active sessions were found."); }
    catch (cause) { setSecurityMessage(cause instanceof Error ? cause.message : "Could not update your sessions."); }
    finally { setBusy(null); }
  }
  return <div className="text-brand-navy"><div className="w-full"><Link href="/account" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue"><ArrowLeft size={16}/> Back to my account</Link><div className="mt-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-brand-blue">My account</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Account settings</h1><p className="mt-2 text-sm text-site-muted">Manage your contact details, email choices and account access.</p></div>{loading ? <div className={`${card} mt-8 text-site-muted`}>Loading your settings…</div> : loadError || !account || !prefs ? <div role="alert" className={`${card} mt-8`}><p>{loadError || "Settings are unavailable."}</p><button type="button" onClick={() => { setLoading(true); setLoadError(""); setRevision(value => value + 1); }} className="mt-4 mr-4 min-h-11 font-semibold text-brand-blue">Try again</button><Link href="/account/sign-in?next=/account/settings" className="mt-4 inline-block text-sm font-semibold text-brand-blue">Sign in again</Link></div> : <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_240px]"><div className="space-y-6"><section className={card} aria-labelledby="profile-title"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#edf2ff] p-2.5 text-brand-blue"><UserRound size={19}/></span><div><h2 id="profile-title" className="text-lg font-bold">Personal details</h2><p className="mt-1 text-sm text-site-muted">We use these details when contacting you about a request.</p></div></div><form onSubmit={saveProfile} className="mt-6 space-y-5"><label className="block text-sm font-semibold">Full name<input required minLength={2} maxLength={180} disabled={busy === "profile"} value={name} onChange={event => setName(event.target.value)} autoComplete="name" className={inputStyle}/></label><label className="block text-sm font-semibold">Phone number<input required maxLength={40} disabled={busy === "profile"} type="tel" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" className={inputStyle}/></label><div><span className="block text-sm font-semibold">Verified email</span><p className="mt-2 rounded-xl border border-site-line bg-site-canvas px-4 py-3 text-sm text-site-muted">{account.email}</p><p className="mt-2 text-xs text-site-muted">Email changes require a new verification flow. Contact our team for help.</p></div><div className="flex flex-wrap items-center gap-4"><button disabled={busy !== null} className="min-h-11 rounded-xl bg-brand-blue px-5 text-sm font-bold text-white disabled:opacity-50">{busy === "profile" ? "Saving…" : "Save details"}</button>{profileMessage && <p role="status" className="text-sm text-site-muted">{profileMessage}</p>}</div></form></section><section className={card} aria-labelledby="notifications-title"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#edf2ff] p-2.5 text-brand-blue"><Bell size={19}/></span><div><h2 id="notifications-title" className="text-lg font-bold">Notification preferences</h2><p className="mt-1 text-sm text-site-muted">Choose the emails you would like to receive about your activity.</p></div></div><form onSubmit={saveNotifications} className="mt-6"><div className="divide-y divide-[#e8edf5]">{choices.map(choice => <label key={choice.key} className="flex cursor-pointer items-center justify-between gap-5 py-4"><span><span className="block text-sm font-semibold">{choice.title}</span><span className="mt-1 block text-xs leading-5 text-site-muted">{choice.description}</span></span><input disabled={busy === "notifications"} type="checkbox" className="size-5 shrink-0 accent-brand-blue" checked={prefs[choice.key]} onChange={event => setPrefs(current => current ? { ...current, [choice.key]: event.target.checked } : current)}/></label>)}</div><p className="mt-3 text-xs leading-5 text-site-muted">Preferences are saved for future email updates. Email alerts are not active yet; sign-in codes and direct replies from our team are unaffected.</p><div className="mt-5 flex flex-wrap items-center gap-4"><button disabled={busy !== null} className="min-h-11 rounded-xl bg-brand-blue px-5 text-sm font-bold text-white disabled:opacity-50">{busy === "notifications" ? "Saving…" : "Save preferences"}</button>{notificationMessage && <p role="status" className="text-sm text-site-muted">{notificationMessage}</p>}</div></form></section><section className={card} aria-labelledby="security-title"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#edf2ff] p-2.5 text-brand-blue"><LockKeyhole size={19}/></span><div><h2 id="security-title" className="text-lg font-bold">Account security</h2><p className="mt-1 text-sm text-site-muted">Your account uses an email code at sign-in. If you no longer recognise another session, sign it out.</p></div></div><button type="button" disabled={busy !== null} onClick={signOutOthers} className="mt-6 min-h-11 rounded-xl border border-site-line px-5 text-sm font-semibold text-brand-navy disabled:opacity-50">{busy === "security" ? "Signing out…" : "Sign out other devices"}</button>{securityMessage && <p role="status" className="mt-3 text-sm text-site-muted">{securityMessage}</p>}</section></div><aside className={`${card} lg:sticky lg:top-8`}><CheckCircle2 size={22} className="text-brand-blue"/><h2 className="mt-3 font-bold">Your account at a glance</h2><p className="mt-2 break-all text-sm text-site-muted">{account.email}</p><p className="mt-4 text-xs leading-5 text-site-muted">Your dashboard remains the place to see selling requests, import requests and vehicle enquiries.</p><Link href="/account" className="mt-5 inline-flex text-sm font-semibold text-brand-blue">Go to my dashboard →</Link></aside></div>}</div></div>;
}
