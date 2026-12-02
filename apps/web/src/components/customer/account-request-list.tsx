"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CarFront, ClipboardList, Ship } from "lucide-react";
import { CustomerRequestError, customerRequest, customerToken, CUSTOMER_TOKEN_KEY } from "@/lib/customer-account";

type Selling = { reference: string; year: number; make: string; model: string; status: string; updatedAt: string; images?: { url: string }[] };
type Import = { reference: string; preferredMake: string; preferredModel: string | null; status: string; updatedAt: string };
type Enquiry = { id: string; status: string; createdAt: string; vehicle: { year: number; make: string; model: string; slug: string } | null };
type Dashboard = { unavailable?: { selling: boolean; imports: boolean; enquiries: boolean }; selling: Selling[]; imports: Import[]; enquiries: Enquiry[] };
type Kind = "selling" | "imports" | "enquiries";
const config = {
  selling: { heading: "Selling requests", intro: "Review every vehicle you have submitted and follow its progress.", empty: "You haven't submitted a vehicle for sale yet.", action: "Sell your car", href: "/sell", icon: CarFront },
  imports: { heading: "Import requests", intro: "Your vehicle sourcing briefs and their latest updates, together in one place.", empty: "You haven't requested an import yet.", action: "Import a car", href: "/import", icon: Ship },
  enquiries: { heading: "Vehicle enquiries", intro: "Keep track of the cars you have asked our team about.", empty: "You haven't enquired about a vehicle yet.", action: "Browse cars", href: "/vehicles", icon: ClipboardList },
} as const;
const labels: Record<string, string> = { SUBMITTED: "Submitted", UNDER_REVIEW: "Under review", INSPECTION_REQUIRED: "Inspection needed", OFFER_MADE: "Offer made", ACCEPTED: "Accepted", REJECTED: "Closed", COMPLETED: "Completed", NEW: "Received", CONTACTED: "Contacted", NEGOTIATING: "In discussion", WON: "Completed", LOST: "Closed", SOURCING: "Sourcing", VEHICLE_FOUND: "Vehicle found", CUSTOMER_APPROVAL: "Your approval needed", PAYMENT_PURCHASE: "Purchase", SHIPPING: "Shipping", CLEARING: "Clearing", READY_FOR_COLLECTION: "Ready for collection", DELIVERED: "Delivered" };

export function AccountRequestList({ kind }: { kind: Kind }) {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await customerRequest<Dashboard>("dashboard")); }
    catch (cause) {
      if (cause instanceof CustomerRequestError && cause.status === 401) { sessionStorage.removeItem(CUSTOMER_TOKEN_KEY); router.replace(`/account/sign-in?next=/account/${kind}`); return; }
      setError(cause instanceof Error ? cause.message : "Could not load your requests.");
    } finally { setLoading(false); }
  }, [kind, router]);
  useEffect(() => { if (!customerToken()) { router.replace(`/account/sign-in?next=/account/${kind}`); return; } void Promise.resolve().then(load); }, [kind, load, router]);
  const { heading, intro, empty, action, href, icon: Icon } = config[kind];
  const unavailable = data?.unavailable?.[kind];
  const items = data?.[kind] ?? [];
  return <main><Link href="/account" className="text-sm font-semibold text-brand-blue">← Account overview</Link><div className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-brand-blue">My account</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">{heading}</h1><p className="mt-2 text-sm leading-6 text-site-muted">{intro}</p></div><Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-blue px-5 text-sm font-semibold text-white">{action}<ArrowRight size={16}/></Link></div>
    <div className="mt-7 rounded-2xl border border-site-line bg-white p-5 shadow-sm sm:p-7">{loading ? <p role="status" className="text-sm text-site-muted">Loading your {heading.toLowerCase()}…</p> : error || unavailable ? <div role="alert"><p className="text-sm text-site-muted">{error || "These requests are temporarily unavailable. Please try again."}</p><button type="button" onClick={() => void load()} className="mt-4 min-h-11 rounded-xl border border-site-line px-4 text-sm font-semibold text-brand-blue">Try again</button></div> : items.length === 0 ? <div className="py-10 text-center"><Icon size={30} className="mx-auto text-brand-blue"/><h2 className="mt-4 text-lg font-bold">{empty}</h2><p className="mt-2 text-sm text-site-muted">When you get started, your requests will appear here.</p><Link href={href} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-blue">{action} <ArrowRight size={16}/></Link></div> : <><p className="mb-3 text-sm text-site-muted">{items.length} {items.length === 1 ? "request" : "requests"}</p><div className="divide-y divide-site-line">{items.map(item => { const title = kind === "selling" ? `${(item as Selling).year} ${(item as Selling).make} ${(item as Selling).model}` : kind === "imports" ? `${(item as Import).preferredMake} ${(item as Import).preferredModel || "vehicle"}` : (item as Enquiry).vehicle ? `${(item as Enquiry).vehicle!.year} ${(item as Enquiry).vehicle!.make} ${(item as Enquiry).vehicle!.model}` : "Vehicle enquiry"; const detail = kind === "selling" ? `/account/selling/${encodeURIComponent((item as Selling).reference)}` : kind === "imports" ? `/account/imports/${encodeURIComponent((item as Import).reference)}` : (item as Enquiry).vehicle?.slug ? `/vehicles/${encodeURIComponent((item as Enquiry).vehicle!.slug)}` : null; const date = kind === "enquiries" ? (item as Enquiry).createdAt : (item as Selling | Import).updatedAt; return <article key={kind === "enquiries" ? (item as Enquiry).id : (item as Selling | Import).reference} className="flex flex-wrap items-center justify-between gap-3 py-5"><div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs text-site-muted">{kind === "enquiries" ? "Enquired" : "Updated"} {new Date(date).toLocaleDateString("en-NG")}{kind !== "enquiries" && ` · ${(item as Selling | Import).reference}`}</p></div><div className="flex items-center gap-3"><span className="rounded-full bg-[#edf2ff] px-3 py-1 text-xs font-semibold text-brand-blue">{labels[item.status] ?? item.status}</span>{detail && <Link href={detail} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-blue">{kind === "enquiries" ? "View vehicle" : "View request"}<ArrowRight size={15}/></Link>}</div></article>; })}</div></>}</div></main>;
}
