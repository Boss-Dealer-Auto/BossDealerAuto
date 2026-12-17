export const requestStageLabel = (value: string) =>
  value
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, (letter) => letter.toUpperCase());
export function OperationsStatusBadge({ status }: { status: string }) {
  const color =
    status === 'SUBMITTED'
      ? 'bg-blue-50 text-brand-blue'
      : ['COMPLETED', 'DELIVERED', 'ACCEPTED'].includes(status)
        ? 'bg-emerald-50 text-emerald-700'
        : status === 'REJECTED'
          ? 'bg-slate-100 text-slate-500'
          : 'bg-amber-50 text-amber-800';
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${color}`}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {requestStageLabel(status)}
    </span>
  );
}

export function requestMoney(value: string | null, currency = 'NGN') {
  return value == null
    ? 'Not provided'
    : `${currency === 'NGN' ? '₦' : `${currency} `}${Number(value).toLocaleString('en-NG')}`;
}
export function importBudget(min: string | null, max: string | null, currency: string) {
  return min != null && max != null
    ? `${requestMoney(min, currency)} – ${requestMoney(max, currency)}`
    : min != null
      ? `From ${requestMoney(min, currency)}`
      : max != null
        ? `Up to ${requestMoney(max, currency)}`
        : 'Budget not provided';
}
