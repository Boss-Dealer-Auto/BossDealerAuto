import LeadsContent from "./leads-content";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return <LeadsContent role={role === "super-admin" ? "super-admin" : "sales"} />;
}
