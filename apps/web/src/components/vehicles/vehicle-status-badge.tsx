import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
export type VehicleStatus = "available" | "reserved" | "sold" | "draft" | "archived";
const styles: Record<VehicleStatus, string> = { available: "bg-green-100 text-green-800", reserved: "bg-amber-100 text-amber-900", sold: "bg-red-100 text-red-800", draft: "bg-slate-200 text-slate-800", archived: "bg-zinc-200 text-zinc-800" };
export function VehicleStatusBadge({ status }: { status: VehicleStatus }) { return <Badge className={cn("capitalize", styles[status])}>{status}</Badge>; }
