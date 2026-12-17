"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import Link from "next/link";
import { adminRequest } from "@/lib/admin-foundation";
import { customerRequest } from "@/lib/customer-account";
type Item = { id: string; title: string; message: string; href: string; readAt: string | null; createdAt: string };
type Inbox = { items: Item[]; unread: number };
export function NotificationInbox({ staff = false, compact = false }: { staff?: boolean; compact?: boolean }) {
 const [open,setOpen]=useState(false);
 const [data,setData]=useState<Inbox>({items:[],unread:0});
 const [error,setError]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const root=useRef<HTMLDivElement>(null);
 const request=useCallback(<T,>(path:string,options?:RequestInit)=>staff ? adminRequest<T>(`admin/${path}`,options) : customerRequest<T>(path,options),[staff]);
 const refresh=useCallback(async()=>{try {setData(await request<Inbox>('inbox'));setError(false);}catch {setError(true);}finally{setLoading(false);}},[request]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},30000);const focus=()=>void refresh();window.addEventListener('focus',focus);return()=>{clearInterval(timer);window.removeEventListener('focus',focus);};},[refresh]);
 useEffect(()=>{if(!open)return;const close=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',close);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape);};},[open]);
 async function mark(id:string){setBusy(true);try{await request(`inbox/${id}/read`,{method:'POST'});await refresh();}catch{setError(true);}finally{setBusy(false);}}
 return <div ref={root} className="relative">
 <button type="button" aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`} aria-expanded={open} onClick={()=>{setOpen(!open);if(!open)void refresh();}} className="relative flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#021f4e] hover:bg-slate-50"><Bell size={19}/>{!staff && !compact && <span>Notifications</span>}{data.unread>0 && <span className="rounded-full bg-[#004cff] px-1.5 text-xs text-white">{data.unread>99?'99+':data.unread}</span>}</button>
 {open && <section aria-label="Notifications" className="fixed inset-x-3 top-20 z-50 max-h-[75vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[min(24rem,calc(100vw-1.5rem))]">
 <div className="flex items-center justify-between border-b border-slate-100 p-4"><h2 className="font-bold text-[#021f4e]">Notifications</h2><button aria-label="Close notifications" onClick={()=>setOpen(false)} className="p-2"><X size={18}/></button></div>
 {error ? <div role="status" className="p-5 text-sm text-slate-600">Could not load notifications. <button onClick={()=>void refresh()} className="font-semibold text-blue-600">Try again</button></div> : loading ? <p role="status" className="p-5 text-sm text-slate-500">Loading notifications…</p> : <>
 {data.unread>0 && <button disabled={busy} onClick={()=>void mark('all')} className="px-4 py-3 text-sm font-semibold text-blue-600 disabled:opacity-50">Mark all as read</button>}
 {data.items.length===0 ? <div className="p-8 text-center"><Bell className="mx-auto mb-3 text-slate-400"/><p className="font-semibold text-[#021f4e]">You’re all caught up</p><p className="mt-1 text-sm text-slate-500">Updates about your account and requests will appear here.</p></div> : data.items.map(item=><article key={item.id} className={`border-t border-slate-100 p-4 ${item.readAt?'':'bg-blue-50/60'}`}><Link href={item.href} onClick={()=>{void mark(item.id);setOpen(false);}} className="block rounded focus-visible:outline-2 focus-visible:outline-blue-600"><p className="text-sm font-semibold text-[#021f4e]">{!item.readAt && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-blue-600"/>}{item.title}</p><p className="mt-1 text-sm text-slate-600">{item.message}</p><time className="mt-2 block text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</time></Link>{!item.readAt && <button disabled={busy} onClick={()=>void mark(item.id)} className="mt-2 text-xs font-semibold text-blue-600 disabled:opacity-50">Mark as read</button>}</article>)}
 {data.items.length===50 && <p className="p-4 text-xs text-slate-500">Showing your latest 50 notifications.</p>}
 </>}
 </section>}
 </div>;
}
