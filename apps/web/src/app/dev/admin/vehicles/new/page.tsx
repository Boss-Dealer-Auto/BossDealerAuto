import { AdminShell } from "@/components/layout/admin-shell";
import { VehicleEditor } from "@/components/vehicles/vehicle-editor";

export default function NewVehiclePreview() {
  return <AdminShell active="Vehicles"><VehicleEditor /></AdminShell>;
}
