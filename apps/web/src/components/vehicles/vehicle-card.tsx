import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { VehicleStatusBadge, type VehicleStatus } from "./vehicle-status-badge";
import type { ReactNode } from "react";
export type Vehicle = { id: string; make: string; model: string; year: number; price: number; condition: string; status: VehicleStatus; imageUrl?: string; imageAlt?: string; mileage?: number };
export function VehicleCard({ vehicle, action, currency = "NGN" }: { vehicle: Vehicle; action?: ReactNode; currency?: string }) {
  return <Card className="overflow-hidden pt-0"><div className="relative flex aspect-[16/10] items-center justify-center bg-slate-100 text-slate-600">{vehicle.imageUrl ? <Image src={vehicle.imageUrl} alt={vehicle.imageAlt ?? `${vehicle.year} ${vehicle.make} ${vehicle.model}`} fill sizes="(max-width: 640px) 100vw, 400px" className="object-cover" /> : <span role="img" aria-label="No vehicle photo available">Photo coming soon</span>}</div><CardContent className="space-y-3"><div className="flex items-start justify-between gap-2"><h3 className="text-lg font-semibold">{vehicle.year} {vehicle.make} {vehicle.model}</h3><VehicleStatusBadge status={vehicle.status} /></div><p className="text-xl font-bold text-brand-blue">{new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(vehicle.price)}</p><p className="text-sm text-muted-foreground">{vehicle.condition}{vehicle.mileage != null && ` · ${new Intl.NumberFormat("en-NG").format(vehicle.mileage)} km`}</p>{action}</CardContent></Card>;
}
