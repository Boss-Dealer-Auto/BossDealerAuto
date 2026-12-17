"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

type ToastKind = "success" | "error" | "warning" | "info";
type Toast = { id: number; kind: ToastKind; message: string; title?: string; duration: number };
type ToastInput = { title?: string; duration?: number };
let nextId = 0;
const listeners = new Set<(toast: Toast) => void>();

function publish(kind: ToastKind, message: string, options: ToastInput = {}) {
  if (!message.trim()) return;
  const toast = { id: ++nextId, kind, message, title: options.title, duration: options.duration ?? (kind === "error" ? 8000 : 5000) };
  listeners.forEach(listener => listener(toast));
}

export const bossToast = {
  success: (message: string, options?: ToastInput) => publish("success", message, options),
  error: (message: string, options?: ToastInput) => publish("error", message, options),
  warning: (message: string, options?: ToastInput) => publish("warning", message, options),
  info: (message: string, options?: ToastInput) => publish("info", message, options),
};

const styles: Record<ToastKind, { border: string; icon: typeof Info; label: string }> = {
  success: { border: "border-emerald-500", icon: CheckCircle2, label: "Success" },
  error: { border: "border-red-500", icon: AlertCircle, label: "Error" },
  warning: { border: "border-amber-500", icon: TriangleAlert, label: "Warning" },
  info: { border: "border-brand-blue", icon: Info, label: "Information" },
};

export function BossToaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => {
    const receive = (toast: Toast) => setToasts(current => [...current.slice(-3), toast]);
    listeners.add(receive);
    return () => { listeners.delete(receive); };
  }, []);
  useEffect(() => {
    const timers = toasts.filter(toast => toast.duration > 0).map(toast => window.setTimeout(() => {
      setToasts(current => current.filter(item => item.id !== toast.id));
    }, toast.duration));
    return () => timers.forEach(window.clearTimeout);
  }, [toasts]);
  if (!toasts.length) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-4 bottom-20 z-[100] flex flex-col gap-3 sm:inset-x-auto sm:right-5 sm:w-96 lg:bottom-4" aria-label="Notifications">
      {toasts.map(toast => {
        const { icon: Icon, border, label } = styles[toast.kind];
        return <div key={toast.id} role={toast.kind === "error" ? "alert" : "status"} className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 border-l-4 ${border} bg-white p-4 text-brand-navy shadow-xl`}>
          <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1"><strong className="text-sm">{toast.title ?? label}</strong><p className="mt-0.5 break-words text-sm text-slate-700">{toast.message}</p></div>
          <button type="button" onClick={() => setToasts(current => current.filter(item => item.id !== toast.id))} aria-label={`Dismiss ${label.toLowerCase()} notification`} className="rounded-md p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-blue"><X size={16} /></button>
        </div>;
      })}
    </div>, document.body,
  );
}
