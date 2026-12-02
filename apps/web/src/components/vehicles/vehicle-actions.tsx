'use client';

import { Menu } from '@base-ui/react/menu';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, MoreHorizontal, Pencil, Archive, Globe, GlobeLock, RotateCcw, Trash2 } from 'lucide-react';
import { inventoryRequest, type Vehicle } from '@/lib/inventory';
import { bossToast } from '@/components/shared/boss-toast';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function VehicleActions({ vehicle, onUpdated }: { vehicle: Vehicle; onUpdated: () => Promise<void> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canDelete = !vehicle.isPublished && (vehicle.status === 'DRAFT' || vehicle.status === 'ARCHIVED');
  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      await inventoryRequest(`/${vehicle.id}`, { method: 'DELETE' });
      setConfirmDelete(false);
      await onUpdated();
      bossToast.success('Vehicle deleted.');
    } catch (error) { bossToast.error(error instanceof Error ? error.message : 'Could not delete the vehicle.'); }
    finally { setBusy(false); }
  }
  async function change(status: Vehicle['status'], isPublished: boolean, success: string) {
    if (busy) return;
    setBusy(true);
    try {
      await inventoryRequest(`/${vehicle.id}/status`, { method: 'PATCH', body: JSON.stringify({ status, isPublished }) });
      await onUpdated();
      bossToast.success(success);
    } catch (error) { bossToast.error(error instanceof Error ? error.message : 'Could not update the vehicle.'); }
    finally { setBusy(false); }
  }
  const item = 'flex w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-brand-navy outline-none data-[highlighted]:bg-[#e8ecff] disabled:cursor-not-allowed disabled:opacity-50';
  return <><Menu.Root><Menu.Trigger aria-label={`More actions for ${vehicle.year} ${vehicle.make} ${vehicle.model}`} className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 text-brand-navy hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue"><MoreHorizontal size={19} aria-hidden="true" /></Menu.Trigger>
    <Menu.Portal><Menu.Positioner side="bottom" align="end" sideOffset={5} className="z-50"><Menu.Popup className="w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-xl outline-none">
      <Menu.Item className={item} onClick={() => router.push(`/dev/admin/vehicles/${vehicle.id}`)}><Eye size={16} /> View details</Menu.Item>
      <Menu.Item className={item} onClick={() => router.push(`/dev/admin/vehicles/${vehicle.id}/edit`)}><Pencil size={16} /> Edit details</Menu.Item>
      {!vehicle.isPublished && vehicle.status !== 'ARCHIVED' && <Menu.Item disabled={busy || !vehicle.images.length} className={item} onClick={() => void change('AVAILABLE', true, 'Vehicle published.')}><Globe size={16} /> Publish</Menu.Item>}
      {vehicle.isPublished && <Menu.Item disabled={busy} className={item} onClick={() => void change(vehicle.status, false, 'Vehicle hidden from buyers.')}><GlobeLock size={16} /> Hide from site</Menu.Item>}
      {vehicle.status !== 'ARCHIVED' ? <Menu.Item disabled={busy} className={item} onClick={() => void change('ARCHIVED', false, 'Vehicle archived.')}><Archive size={16} /> Archive</Menu.Item> : <Menu.Item disabled={busy} className={item} onClick={() => void change('DRAFT', false, 'Vehicle restored as a draft.')}><RotateCcw size={16} /> Restore draft</Menu.Item>}
      <Menu.Separator className="my-1 h-px bg-slate-100" />
      <Menu.Item disabled={busy || !canDelete} className={item} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete vehicle</Menu.Item>
      {!canDelete && <p className="px-3 pb-2 text-xs leading-4 text-slate-500">Only hidden drafts or archived vehicles can be deleted. Vehicles with leads must remain archived.</p>}
    </Menu.Popup></Menu.Positioner></Menu.Portal>
  </Menu.Root><Dialog open={confirmDelete} onOpenChange={setConfirmDelete}><DialogContent>
    <DialogHeader><DialogTitle>Delete this vehicle?</DialogTitle><DialogDescription>This permanently removes {vehicle.year} {vehicle.make} {vehicle.model} and its image references from the database. Hosted Cloudinary files remain. Vehicles with customer leads cannot be deleted.</DialogDescription></DialogHeader>
    <DialogFooter><DialogClose disabled={busy} className="rounded-lg border border-slate-200 px-4 py-2">Cancel</DialogClose><button type="button" disabled={busy} onClick={() => void remove()} className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white disabled:opacity-50">{busy ? 'Deleting…' : 'Delete vehicle'}</button></DialogFooter>
  </DialogContent></Dialog></>;
}
