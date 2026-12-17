import type { LeadStatus } from '@/lib/leads';

export const leadStageLabels: Record<LeadStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  NEGOTIATING: 'Negotiating',
  WON: 'Won',
  LOST: 'Lost',
};
const styles: Record<LeadStatus, string> = {
  NEW: 'bg-blue-50 text-brand-blue',
  CONTACTED: 'bg-slate-100 text-slate-700',
  NEGOTIATING: 'bg-amber-50 text-amber-800',
  WON: 'bg-emerald-50 text-emerald-700',
  LOST: 'bg-slate-100 text-slate-500',
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${styles[status]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {leadStageLabels[status]}
    </span>
  );
}
