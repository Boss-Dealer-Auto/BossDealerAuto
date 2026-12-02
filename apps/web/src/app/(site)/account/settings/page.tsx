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
const card = "rounded-2xl border border-[#dce4f0] bg-white p-5 shadow-sm sm:p-7";
const inputStyle = "mt-2 h-12 w-full rounded-xl border border-[#dce4f0] bg-white px-4 text-sm text-[#10213b] outline-none focus:border-[#004cff] focus:ring-4 focus:ring-[#004cff]/10";

export default function AccountSettings() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState<"profile" | "notifications" | "security" | null>(null);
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
  }, [router]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setProfileMessage(""); setBusy("profile");
    try { const result = await customerRequest<Account>("profile", { method: "PATCH", body: JSON.stringify({ fullName: name.trim(), phone: phone.trim() }) }); setAccount(result); setName(result.fullName ?? ""); setPhone(result.phone ?? ""); setProfileMessage("Your details have been saved."); }
    catch (cause) { setProfileMessage(cause instanceof Error ? cause.message : "Could not save your details."); }
    finally { setBusy(null); }
  }
  async function saveNotifications(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!prefs) return; setNotificationMessage(""); setBusy("notifications");
    try { const result = await customerRequest<Account>("notifications", { method: "PATCH", body: JSON.stringify(prefs) }); setPrefs(result.notifications); setNotificationMessage("Your preferences have been saved."); }
    catch (cause) { setNotificationMessage(cause instanceof Error ? cause.message : "Could not save preferences."); }
    finally { setBusy(null); }
  }
  async function signOutOthers() {
    setSecurityMessage(""); setBusy("security");
    try { const result = await customerRequest<{ revoked: number }>("auth/logout-others", { method: "POST" }); setSecurityMessage(result.revoked ? `${result.revoked} other session${result.revoked === 1 ? "" : "s"} signed out.` : "No other active sessions were found."); }
    catch (cause) { setSecurityMessage(cause instanceof Error ? cause.message : "Could not update your sessions."); }
    finally { setBusy(null); }
  }
  return <main className="text-[#10213b]"><div className="w-full"><Link href="/account" className="inline-flex items-center gap-2 text-sm font-semibold text-[#004cff]"><ArrowLeft size={16}/> Back to my account</Link><div className="mt-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-[#004cff]">My account</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Account settings</h1><p className="mt-2 text-sm text-[#53627a]">Manage your contact details, email choices and account access.</p></div>{loading ? <div className={`${card} mt-8 text-[#53627a]`}>Loading your settings…</div> : loadError || !account || !prefs ? <div role="alert" className={`${card} mt-8`}><p>{loadError || "Settings are unavailable."}</p><Link href="/account/sign-in?next=/account/settings" className="mt-4 inline-block text-sm font-semibold text-[#004cff]">Sign in again</Link></div> : <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_240px]"><div className="space-y-6"><section className={card} aria-labelledby="profile-title"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#edf2ff] p-2.5 text-[#004cff]"><UserRound size={19}/></span><div><h2 id="profile-title" className="text-lg font-bold">Personal details</h2><p className="mt-1 text-sm text-[#53627a]">We use these details when contacting you about a request.</p></div></div><form onSubmit={saveProfile} className="mt-6 space-y-5"><label className="block text-sm font-semibold">Full name<input required value={name} onChange={event => setName(event.target.value)} autoComplete="name" className={inputStyle}/></label><label className="block text-sm font-semibold">Phone number<input required type="tel" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" className={inputStyle}/></label><div><span className="block text-sm font-semibold">Verified email</span><p className="mt-2 rounded-xl border border-[#e3e9f5] bg-[#f7f9fc] px-4 py-3 text-sm text-[#53627a]">{account.email}</p><p className="mt-2 text-xs text-[#53627a]">Email changes require a new verification flow. Contact our team for help.</p></div><div className="flex flex-wrap items-center gap-4"><button disabled={busy !== null} className="min-h-11 rounded-xl bg-[#004cff] px-5 text-sm font-bold text-white disabled:opacity-50">{busy === "profile" ? "Saving…" : "Save details"}</button>{profileMessage && <p role="status" className="text-sm text-[#53627a]">{profileMessage}</p>}</div></form></section><section className={card} aria-labelledby="notifications-title"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#edf2ff] p-2.5 text-[#004cff]"><Bell size={19}/></span><div><h2 id="notifications-title" className="text-lg font-bold">Notification preferences</h2><p className="mt-1 text-sm text-[#53627a]">Choose the emails you would like to receive about your activity.</p></div></div><form onSubmit={saveNotifications} className="mt-6"><div className="divide-y divide-[#e8edf5]">{choices.map(choice => <label key={choice.key} className="flex cursor-pointer items-center justify-between gap-5 py-4"><span><span className="block text-sm font-semibold">{choice.title}</span><span className="mt-1 block text-xs leading-5 text-[#53627a]">{choice.description}</span></span><input type="checkbox" className="size-5 shrink-0 accent-[#004cff]" checked={prefs[choice.key]} onChange={event => setPrefs(current => current ? { ...current, [choice.key]: event.target.checked } : current)}/></label>)}</div><p className="mt-3 text-xs leading-5 text-[#53627a]">Preferences are saved for future email updates. Email alerts are not active yet; sign-in codes and direct replies from our team are unaffected.</p><div className="mt-5 flex flex-wrap items-center gap-4"><button disabled={busy !== null} className="min-h-11 rounded-xl bg-[#004cff] px-5 text-sm font-bold text-white disabled:opacity-50">{busy === "notifications" ? "Saving…" : "Save preferences"}</button>{notificationMessage && <p role="status" className="text-sm text-[#53627a]">{notificationMessage}</p>}</div></form></section><section className={card} aria-labelledby="security-title"><div className="flex items-start gap-3"><span className="rounded-xl bg-[#edf2ff] p-2.5 text-[#004cff]"><LockKeyhole size={19}/></span><div><h2 id="security-title" className="text-lg font-bold">Account security</h2><p className="mt-1 text-sm text-[#53627a]">Your account uses an email code at sign-in. If you no longer recognise another session, sign it out.</p></div></div><button type="button" disabled={busy !== null} onClick={signOutOthers} className="mt-6 min-h-11 rounded-xl border border-[#dce4f0] px-5 text-sm font-semibold text-[#10213b] disabled:opacity-50">{busy === "security" ? "Signing out…" : "Sign out other devices"}</button>{securityMessage && <p role="status" className="mt-3 text-sm text-[#53627a]">{securityMessage}</p>}</section></div><aside className={`${card} lg:sticky lg:top-8`}><CheckCircle2 size={22} className="text-[#004cff]"/><h2 className="mt-3 font-bold">Your account at a glance</h2><p className="mt-2 break-all text-sm text-[#53627a]">{account.email}</p><p className="mt-4 text-xs leading-5 text-[#53627a]">Your dashboard remains the place to see selling requests, import requests and vehicle enquiries.</p><Link href="/account" className="mt-5 inline-flex text-sm font-semibold text-[#004cff]">Go to my dashboard →</Link></aside></div>}</div></main>;
}
