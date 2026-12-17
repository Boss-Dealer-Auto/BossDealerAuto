import { Suspense } from 'react';
import { SupportCases } from '@/components/admin/support-cases';
async function Content({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return <SupportCases initialId={id} />;
}
export default function Page(props: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Content {...props} />
    </Suspense>
  );
}
