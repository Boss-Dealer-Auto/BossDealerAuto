import { AdminShell } from "@/components/layout/admin-shell";
import { VehicleEditor } from "@/components/vehicles/vehicle-editor";

export default async function EditVehiclePreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminShell active="Vehicles"><VehicleEditor mode="edit" id={id} /></AdminShell>;
}
