"use client";
import { useState } from "react";
import { CarFront, Inbox, Users } from "lucide-react";
import { BossButton } from "@/components/shared/boss-button";
import { bossToast } from "@/components/shared/boss-toast";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { FormSection } from "@/components/shared/form-section";
import { RequestStatusBadge } from "@/components/shared/request-status-badge";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { ImageUploader } from "@/components/shared/image-uploader";
import { VehicleStatusBadge, type VehicleStatus } from "@/components/vehicles/vehicle-status-badge";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { VehicleFilter, emptyVehicleFilters } from "@/components/vehicles/vehicle-filter";
import { DashboardStatCard } from "@/components/admin/dashboard-stat-card";
import { DataTable } from "@/components/admin/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
const vehicle = { id: "demo-1", make: "Toyota", model: "Camry LE", year: 2022, price: 18500000, condition: "Foreign used", status: "available" as const, mileage: 42000 };
export function ComponentPreview() {
  const [filters, setFilters] = useState(emptyVehicleFilters); const [showRows, setShowRows] = useState(true);
  return <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8"><PageHeader title="Boss Dealer components" description="Development preview · Tab through controls to inspect focus states." action={<BossButton>New listing</BossButton>} />
    <section className="space-y-4"><h2 className="text-xl font-semibold">Buttons</h2><div className="flex flex-wrap gap-3"><BossButton>I&apos;m Interested</BossButton><BossButton brandVariant="secondary">Sell Your Car</BossButton><BossButton brandVariant="outline">View Details</BossButton><BossButton loading>Saving</BossButton><BossButton disabled>Disabled</BossButton></div></section>
    <section className="space-y-4"><h2 className="text-xl font-semibold">Notifications</h2><div className="flex flex-wrap gap-3"><BossButton onClick={() => bossToast.success("Vehicle saved successfully.")}>Success toast</BossButton><BossButton brandVariant="outline" onClick={() => bossToast.error("Could not save the vehicle. Please try again.")}>Error toast</BossButton><BossButton brandVariant="outline" onClick={() => bossToast.warning("Add a photo before publishing.")}>Warning toast</BossButton><BossButton brandVariant="outline" onClick={() => bossToast.info("Your draft is only visible to staff.")}>Info toast</BossButton></div></section>
    <section className="space-y-4"><h2 className="text-xl font-semibold">Vehicle status badges</h2><div className="flex flex-wrap gap-2">{(["available", "reserved", "sold", "draft", "archived"] as VehicleStatus[]).map(status => <VehicleStatusBadge key={status} status={status} />)}</div><h3 className="font-medium">Request status badges</h3><div className="flex flex-wrap gap-2">{(["new", "in_progress", "completed", "cancelled"] as const).map(status => <RequestStatusBadge key={status} status={status} />)}</div></section>
    <section className="space-y-4"><h2 className="text-xl font-semibold">Vehicle cards</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><VehicleCard vehicle={vehicle} action={<BossButton brandVariant="outline">View Details</BossButton>} /><VehicleCard vehicle={{ ...vehicle, id: "demo-2", model: "Corolla", status: "sold" }} /></div></section>
    <VehicleFilter value={filters} onChange={setFilters} onReset={() => setFilters(emptyVehicleFilters)} makes={["Toyota", "Honda", "Mercedes-Benz"]} />
    <section className="space-y-4"><h2 className="text-xl font-semibold">Dashboard stats</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><DashboardStatCard label="Available vehicles" value={28} icon={<CarFront />} /><DashboardStatCard label="Open leads" value={12} icon={<Users />} /><DashboardStatCard label="Sell requests" value={4} /><DashboardStatCard label="Import requests" value={2} /></div></section>
    <FormSection title="Vehicle enquiry" description="Required fields, validation and upload preview"><div className="space-y-2"><Label htmlFor="preview-name">Full name</Label><Input id="preview-name" placeholder="Enter your full name" required /></div><div className="space-y-2"><Label htmlFor="preview-phone">Phone number</Label><Input id="preview-phone" type="tel" placeholder="+234 800 000 0000" /></div><div className="space-y-2"><Label htmlFor="preview-error">Error example</Label><Input id="preview-error" aria-invalid="true" aria-describedby="preview-error-message" /><p id="preview-error-message" role="alert" className="text-sm text-red-700">This field is required.</p></div><div className="space-y-2"><Label htmlFor="preview-disabled">Disabled field</Label><Input id="preview-disabled" disabled value="Unavailable" readOnly /></div><div className="sm:col-span-2"><ImageUploader /></div></FormSection>
    <section className="space-y-4"><h2 className="text-xl font-semibold">Table, empty and loading</h2><BossButton brandVariant="outline" onClick={() => setShowRows(!showRows)}>Toggle empty table</BossButton><DataTable rows={showRows ? [vehicle] : []} getRowKey={row => row.id} columns={[{ key: "name", header: "Vehicle", cell: row => `${row.year} ${row.make} ${row.model}` }, { key: "status", header: "Status", cell: row => <VehicleStatusBadge status={row.status} /> }]} /><EmptyState icon={<Inbox />} title="No vehicles found" description="Try clearing the filters or add a new listing." action={<BossButton>Add vehicle</BossButton>} /><Card className="p-4" aria-label="Loading vehicle"><Skeleton className="h-32 w-full" /><Skeleton className="h-4 w-1/2" /><span className="sr-only">Loading vehicle</span></Card></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">Confirmation dialog</h2><ConfirmationDialog trigger={<BossButton brandVariant="outline">Archive vehicle</BossButton>} title="Archive this vehicle?" description="The listing will no longer appear in the catalogue." confirmLabel="Archive" onConfirm={() => {}} /></section>
  </main>;
}
