import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { AuthLayout } from "@/components/admin/auth-layout";

export default function Page() { return <AuthLayout eyebrow="Session ended" title="Please sign in again" description="Your staff session has ended. Sign in again to continue working in the admin console."><div className="mt-9 rounded-xl border border-blue-100 bg-[#f0f3ff] p-5"><Clock3 className="text-brand-blue" size={22} /><p className="mt-3 text-sm leading-6 text-slate-700">For your security, staff sessions expire. Your access and current permissions will be checked when you sign in.</p></div><Link href="/dev/admin/login" className="mt-6 flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-blue text-sm font-bold text-white">Sign in again <ArrowRight size={17} /></Link></AuthLayout>; }
