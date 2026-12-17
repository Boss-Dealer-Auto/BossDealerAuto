import Link from 'next/link';

export const importStages = [
  { code: 'SUBMITTED', label: 'Submitted' },
  { code: 'UNDER_REVIEW', label: 'Under review' },
  { code: 'SOURCING', label: 'Sourcing' },
  { code: 'VEHICLE_FOUND', label: 'Vehicle found' },
  { code: 'CUSTOMER_APPROVAL', label: 'Customer approval' },
  { code: 'PAYMENT_PURCHASE', label: 'Payment & purchase' },
  { code: 'SHIPPING', label: 'Shipping' },
  { code: 'CLEARING', label: 'Clearing' },
  { code: 'READY_FOR_COLLECTION', label: 'Ready for collection' },
  { code: 'DELIVERED', label: 'Delivered' },
] as const;

export function ImportTabs({
  current,
  id,
}: {
  current: 'queue' | 'detail' | 'status' | 'assignment';
  id?: string;
}) {
  const tabs = [
    { key: 'queue', label: 'Request queue', href: '/dev/admin/import-requests' },
    { key: 'detail', label: 'Request detail', href: '/dev/admin/import-requests/detail' },
    { key: 'status', label: 'Status management', href: '/dev/admin/import-requests/status' },
    { key: 'assignment', label: 'Assignment', href: '/dev/admin/import-requests/assignment' },
  ] as const;
  return (
    <nav
      aria-label="Import operations"
      className="flex gap-1 overflow-x-auto border-b border-slate-200"
    >
      {tabs
        .filter((tab) => tab.key === 'queue' || id || tab.key === current)
        .map((tab) => (
          <Link
            key={tab.key}
            href={id && tab.key !== 'queue' ? `${tab.href}?id=${encodeURIComponent(id)}` : tab.href}
            aria-current={current === tab.key ? 'page' : undefined}
            className={`whitespace-nowrap px-4 py-3 text-sm font-semibold ${current === tab.key ? 'border-b-2 border-brand-blue text-brand-blue' : 'text-slate-500 hover:text-brand-navy'}`}
          >
            {tab.label}
          </Link>
        ))}
    </nav>
  );
}
