import type { BlogStatus } from '@/lib/blog';

export const blogStatusLabels: Record<BlogStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};
const colors: Record<BlogStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-800',
  PUBLISHED: 'bg-emerald-50 text-emerald-700',
  ARCHIVED: 'bg-slate-100 text-slate-500',
};
export function BlogStatusBadge({ status }: { status: BlogStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${colors[status]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {blogStatusLabels[status]}
    </span>
  );
}
