import type { ReactNode } from "react";
export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="space-y-4 rounded-xl border p-4 sm:p-6" aria-label={title}><div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="text-sm text-muted-foreground">{description}</p>}</div><div className="grid gap-4 sm:grid-cols-2">{children}</div></section>;
}
