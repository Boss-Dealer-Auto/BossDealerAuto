import type { ReactNode } from "react";
export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center">{icon && <div className="mb-3 text-muted-foreground" aria-hidden="true">{icon}</div>}<h3 className="font-semibold">{title}</h3>{description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}{action && <div className="mt-4">{action}</div>}</div>;
}
