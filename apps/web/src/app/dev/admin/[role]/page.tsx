import { notFound } from 'next/navigation';
import SuperAdminDashboard from '../page';
import SalesDashboard from './sales-dashboard';
import ContentDashboard from './content-dashboard';

export default async function RoleDashboard({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (role === 'super-admin') return <SuperAdminDashboard />;
  if (role === 'sales') return <SalesDashboard />;
  if (role !== 'content') notFound();
  return <ContentDashboard />;
}
