import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { AuthLayout } from "@/components/admin/auth-layout";

export default function Page() { return <AuthLayout eyebrow="Access restricted" title="This area is not available" description="Your staff account does not have permission to open this section. Your Super Admin can review your role and access."><div className="mt-9 rounded-xl border border-amber-200 bg-amber-50 p-5"><ShieldAlert className="text-amber-700" size={22} /><p className="mt-3 text-sm leading-6 text-amber-900">If you believe you should have access, ask your Super Admin to check your assigned role. Signing in with another staff account may also resolve this.</p></div><Link href="/dev/admin/login" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-brand-blue hover:underline"><ArrowLeft size={16} /> Return to sign in</Link></AuthLayout>; }
