import { ImportAssignmentScreen } from "@/components/admin/import-assignment";

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return <ImportAssignmentScreen id={id} />;
}
