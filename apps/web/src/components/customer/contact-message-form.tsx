"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { BossSelect } from "@/components/shared/boss-select";
import { publicRequest } from "@/lib/public-site";

export function ContactMessageForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("General question");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    if (name.trim().length < 2 || message.trim().length < 10) { setError("Enter your name and a message of at least 10 characters."); return; }
    setSending(true); setError("");
    try {
      await publicRequest<{ received: true }>("contact/messages", { method: "POST", body: JSON.stringify({ fullName: name.trim(), email: email.trim(), phone: phone.trim(), topic, message: message.trim(), website }) });
      setSent(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "We couldn't send your message. Please try again."); }
    finally { setSending(false); }
  }
  const input = "mt-2 min-h-12 w-full rounded-xl border border-site-line bg-site-canvas px-4 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20";
  if (sent) return <div role="status" className="mt-6 rounded-2xl border border-site-line bg-white p-7"><CheckCircle2 size={32} className="text-emerald-600"/><h2 className="mt-4 text-xl font-bold">Your message was sent.</h2><p className="mt-2 text-sm leading-6 text-site-muted">Your message has been accepted for delivery to our team. They can reply to the email address you provided.</p><button type="button" onClick={() => { setSent(false); setMessage(""); }} className="mt-5 min-h-11 text-sm font-semibold text-brand-blue">Send another message</button></div>;
  return <form aria-busy={sending} onSubmit={submit} className="mt-6 rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-7"><div className="grid gap-5 sm:grid-cols-2"><label className="text-sm font-semibold">Full name *<input required minLength={2} maxLength={180} autoComplete="name" value={name} onChange={event => setName(event.target.value)} className={input}/></label><label className="text-sm font-semibold">Email address *<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className={input}/></label></div><label className="mt-5 block text-sm font-semibold">Phone number (optional)<input type="tel" maxLength={40} autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} className={input}/></label><label className="mt-5 block text-sm font-semibold">What can we help with? *<BossSelect required value={topic} onChange={event => setTopic(event.target.value)} className={input}><option>General question</option><option>Buying a car</option><option>Selling a car</option><option>Importing a car</option><option>An existing request</option></BossSelect></label><label className="mt-5 block text-sm font-semibold">Your message *<textarea required minLength={10} maxLength={2000} rows={5} value={message} onChange={event => setMessage(event.target.value)} placeholder="Tell us what you need help with…" className={`${input} resize-y py-3`}/></label><div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)}/></label></div><p className="mt-3 text-xs text-site-muted">We will use your contact details to respond. Please do not include passwords, verification codes or payment card details.</p>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}<button type="submit" disabled={sending} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-blue px-6 text-sm font-bold text-white disabled:opacity-60">{sending ? "Sending…" : "Send message"} <Send size={17}/></button></form>;
}
