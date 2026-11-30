import LeadDetailContent from "./lead-detail-content";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ role?: string }> }) { const [{ id }, { role }] = await Promise.all([params, searchParams]); return <LeadDetailContent id={id} role={role === "super-admin" ? "super-admin" : "sales"} />; }
