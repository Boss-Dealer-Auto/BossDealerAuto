"use client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { BossButton } from "./boss-button";
import type { ReactNode } from "react";
export function ConfirmationDialog({ trigger, title, description, confirmLabel = "Confirm", onConfirm, loading = false }: { trigger: ReactNode; title: string; description: string; confirmLabel?: string; onConfirm: () => void | Promise<void>; loading?: boolean }) {
  return <Dialog><DialogTrigger render={<span className="inline-flex" />}>{trigger}</DialogTrigger><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><DialogFooter showCloseButton><BossButton type="button" onClick={onConfirm} loading={loading}>{confirmLabel}</BossButton></DialogFooter></DialogContent></Dialog>;
}
