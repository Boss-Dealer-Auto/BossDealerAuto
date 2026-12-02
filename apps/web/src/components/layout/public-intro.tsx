import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function PublicIntro({ eyebrow, title, description, next }: { eyebrow: string; title: string; description: string; next: string }) {
  return <section className="bg-site-canvas py-20 sm:py-28"><div className="mx-auto max-w-[1320px] px-4 sm:px-5 lg:px-6"><div className="max-w-2xl rounded-2xl border border-site-line bg-white p-6 shadow-sm sm:p-10"><p className="text-xs font-bold uppercase tracking-[.16em] text-brand-blue">{eyebrow}</p><h1 className="mt-4 text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">{title}</h1><p className="mt-5 text-base leading-7 text-site-muted">{description}</p><div className="mt-8 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-brand-navy">This page is being prepared. {next}</div><Link href="/" className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-brand-blue hover:underline focus-visible:outline-2 focus-visible:outline-brand-blue"><ArrowLeft size={17} />Back to home</Link></div></div></section>;
}
