import { Card, CardContent } from "@/components/ui/card";
import type { ReactNode } from "react";
export function DashboardStatCard({ label, value, icon, description }: { label: string; value: number | string; icon?: ReactNode; description?: string }) {
  return <Card><CardContent className="space-y-2"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>{label}</span><span aria-hidden="true">{icon}</span></div><p className="text-3xl font-bold tabular-nums">{value}</p>{description && <p className="text-xs text-muted-foreground">{description}</p>}</CardContent></Card>;
}
