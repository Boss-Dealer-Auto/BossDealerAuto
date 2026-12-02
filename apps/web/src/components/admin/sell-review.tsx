"use client";

import { BossSelect } from '@/components/shared/boss-select';
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Camera, ClipboardCheck, FileCheck2, UserRound } from "lucide-react";
import { SellPage } from "@/components/admin/sell-flow";
import { sellRequest, sellStatuses, type SellRequest, type SellStatus } from "@/lib/sell-requests";

const options: Record<SellStatus, SellStatus[]> = { SUBMITTED: ["UNDER_REVIEW"], UNDER_REVIEW: ["INSPECTION_REQUIRED", "OFFER_MADE", "REJECTED"], INSPECTION_REQUIRED: ["OFFER_MADE", "REJECTED"], OFFER_MADE: ["ACCEPTED", "REJECTED"], ACCEPTED: ["COMPLETED"], REJECTED: [], COMPLETED: [] };
const label = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/^./, letter => letter.toUpperCase());
function Fields({ values }: { values: [string, string | number | null | undefined][] }) { return <div className="mt-5 grid gap-4 sm:grid-cols-2">{values.map(([name, value]) => <div key={name} className="border-b border-slate-100 pb-3"><p className="text-xs text-slate-500">{name}</p><p className="mt-1 text-sm font-medium text-brand-navy">{value ?? "-"}</p></div>)}</div>; }

export function SellReview({ id }: { id?: string }) {
  const [record, setRecord] = useState<SellRequest | null>(null); const [error, setError] = useState(""); const [loading, setLoading] = useState(Boolean(id)); const [saving, setSaving] = useState(false);
  const [stage, setStage] = useState<SellStatus | "">(""); const [note, setNote] = useState(""); const [offerPrice, setOfferPrice] = useState(""); const [internalNote, setInternalNote] = useState("");
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try { const item = await sellRequest<SellRequest>(`/${encodeURIComponent(id)}`); setRecord(item); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load request"); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);
  async function saveStatus() {
    if (!id || !stage || note.trim().length < 3 || stage === "OFFER_MADE" && !/^[1-9]\d{0,12}(?:\.\d{1,2})?$/.test(offerPrice)) return;
    setSaving(true);
    try { await sellRequest(`/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify({ status: stage, note: note.trim(), ...(stage === "OFFER_MADE" ? { offerPrice } : {}) }) }); setNote(""); setStage(""); setOfferPrice(""); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not change stage"); }
    finally { setSaving(false); }
  }
  async function saveNote() {
    if (!id || internalNote.trim().length < 3) return;
    setSaving(true);
    try { await sellRequest(`/${encodeURIComponent(id)}/notes`, { method: "POST", body: JSON.stringify({ note: internalNote.trim() }) }); setInternalNote(""); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save note"); }
    finally { setSaving(false); }
  }
  return <SellPage current="detail" id={id} title="Seller request review" description="Inspect vehicle information, ownership, photos, documents, and the review stage.">
    <Link href="/dev/admin/sell-requests" className="text-sm font-semibold text-brand-blue">← Sell requests</Link>
    {!id && <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm">Select a request from the queue first.</p>}
    {loading && <p className="text-sm text-slate-500">Loading request…</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error} <button className="underline" onClick={() => void load()}>Retry</button></p>}
    {record && <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]"><div className="space-y-5"><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="flex items-center gap-2 text-lg font-bold text-brand-navy"><UserRound size={19} className="text-brand-blue" /> Seller & ownership</h2><Fields values={[["Seller name", record.sellerName], ["Phone", record.sellerPhone], ["Email", record.sellerEmail], ["Location", record.sellerLocation], ["Registered owner", record.isRegisteredOwner ? "Yes" : "No"], ["Relationship to owner", record.ownerRelationship]]} /></section>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="flex items-center gap-2 text-lg font-bold text-brand-navy"><ClipboardCheck size={19} className="text-brand-blue" /> Vehicle information</h2><Fields values={[["Make", record.make], ["Model", record.model], ["Trim", record.trim], ["Year", record.year], ["Mileage", record.mileage], ["Transmission", record.transmission], ["Fuel type", record.fuelType], ["Colour", record.colour], ["Condition", record.condition], ["Expected price", record.expectedPrice ? `NGN ${record.expectedPrice}` : null], ["Offer price", record.offerPrice ? `NGN ${record.offerPrice}` : null]]} /><h3 className="mt-6 text-sm font-bold text-brand-navy">Seller description</h3><p className="mt-2 text-sm text-slate-500">{record.description || "No description supplied."}</p></section>
      <div className="grid gap-5 md:grid-cols-2"><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 font-bold text-brand-navy"><Camera size={19} className="text-brand-blue" /> Vehicle photos</h2>{record.images?.length ? <div className="mt-4 grid grid-cols-2 gap-3">{record.images.map(image => <a key={image.id} href={image.url} target="_blank" rel="noopener noreferrer" className="block"><div role="img" aria-label="Seller vehicle photo" className="h-32 rounded-lg bg-slate-100 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(image.url)})` }} /></a>)}</div> : <p className="mt-4 text-sm text-slate-500">No photos submitted.</p>}</section><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 font-bold text-brand-navy"><FileCheck2 size={19} className="text-brand-blue" /> Document availability</h2>{record.documents?.length ? <ul className="mt-4 space-y-2 text-sm">{record.documents.map(doc => <li key={doc.documentTypeId}>{doc.documentType.label}: {doc.isAvailable ? "Available" : "Not available"}</li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No documents listed.</p>}</section></div>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold text-brand-navy">Review history</h2>{record.history?.length ? <ol className="mt-4 space-y-3">{record.history.map(entry => <li key={entry.id} className="border-t border-slate-100 pt-3 text-sm"><p className="font-semibold text-brand-navy">{entry.toStatus ? label(entry.toStatus) : "Internal note"}</p><p className="text-slate-500">{new Date(entry.createdAt).toLocaleString()} · {entry.actor?.fullName ?? "System"}</p><p className="mt-1">{entry.note}</p></li>)}</ol> : <p className="mt-4 text-sm text-slate-500">No review history yet.</p>}</section></div>
      <aside className="h-fit space-y-5"><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold text-brand-navy">Review progress</h2><ol className="mt-5 space-y-3">{sellStatuses.map((value, i) => <li key={value} className={`text-sm ${value === record.status ? "font-bold text-brand-blue" : "text-slate-600"}`}>{i + 1}. {label(value)}</li>)}</ol></section><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-bold text-brand-navy">Update stage</h3><BossSelect aria-label="Next review stage" value={stage} onChange={e => setStage(e.target.value as SellStatus | "")} className="mt-4 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Select next stage</option>{options[record.status].map(value => <option key={value} value={value}>{label(value)}</option>)}</BossSelect>{stage === "OFFER_MADE" && <label className="mt-3 block text-sm">Offer price (NGN)<input value={offerPrice} onChange={e => setOfferPrice(e.target.value)} inputMode="decimal" className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>}<textarea aria-label="Reason for stage change" value={note} onChange={e => setNote(e.target.value)} maxLength={5000} rows={3} placeholder="Reason for change (at least 3 characters)" className="mt-3 w-full rounded-lg border border-slate-200 p-3 text-sm" /><button disabled={saving || !stage || note.trim().length < 3 || stage === "OFFER_MADE" && !/^[1-9]\d{0,12}(?:\.\d{1,2})?$/.test(offerPrice)} onClick={() => void saveStatus()} className="mt-2 w-full rounded-lg bg-brand-blue px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">Save stage</button></section><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-bold text-brand-navy">Internal review note</h3><textarea aria-label="Internal review note" value={internalNote} onChange={e => setInternalNote(e.target.value)} maxLength={5000} rows={3} className="mt-3 w-full rounded-lg border border-slate-200 p-3 text-sm" /><button disabled={saving || internalNote.trim().length < 3} onClick={() => void saveNote()} className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold disabled:opacity-50">Add note</button></section></aside></div>}
  </SellPage>;
}
