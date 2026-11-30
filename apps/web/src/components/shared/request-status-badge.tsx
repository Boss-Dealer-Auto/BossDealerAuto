import { Badge } from "@/components/ui/badge";
export type RequestStatus = "new" | "in_progress" | "completed" | "cancelled";
const styles: Record<RequestStatus, string> = { new: "bg-blue-100 text-blue-900", in_progress: "bg-amber-100 text-amber-900", completed: "bg-green-100 text-green-800", cancelled: "bg-zinc-200 text-zinc-800" };
export function RequestStatusBadge({ status }: { status: RequestStatus }) { return <Badge className={styles[status]}>{status.replace("_", " ")}</Badge>; }
