import { SupportProfile } from '@/components/admin/support-profile';
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return <SupportProfile customerId={id ?? ''} />;
}
