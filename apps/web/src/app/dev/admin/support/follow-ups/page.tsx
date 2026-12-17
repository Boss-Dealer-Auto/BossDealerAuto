import { Suspense } from 'react';
import { SupportFollowUps } from '@/components/admin/support-follow-ups';
async function Content({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return <SupportFollowUps initialId={id} />;
}
export default function Page(props: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Content {...props} />
    </Suspense>
  );
}
