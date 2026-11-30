"use client";
import { useEffect, useId, useState } from "react";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BossButton } from "./boss-button";
export function ImageUploader({ onChange, maxFiles = 5, maxSizeMb = 5, disabled = false }: { onChange?: (files: File[]) => void; maxFiles?: number; maxSizeMb?: number; disabled?: boolean }) {
  const id = useId(); const [files, setFiles] = useState<File[]>([]); const [error, setError] = useState("");
  function add(list: FileList | null) { if (!list) return; const next = [...files, ...Array.from(list)]; if (next.length > maxFiles) { setError(`Select up to ${maxFiles} images.`); return; } if (next.some(file => !file.type.startsWith("image/") || file.size > maxSizeMb * 1024 * 1024)) { setError(`Only images under ${maxSizeMb} MB are allowed.`); return; } setError(""); setFiles(next); onChange?.(next); }
  function remove(index: number) { const next = files.filter((_, i) => i !== index); setFiles(next); onChange?.(next); }
  return <div className="space-y-3"><Label htmlFor={id}>Vehicle photos</Label><Input id={id} type="file" accept="image/*" multiple disabled={disabled} aria-describedby={`${id}-help ${id}-error`} onChange={event => { add(event.target.files); event.target.value = ""; }} /><p id={`${id}-help`} className="text-xs text-muted-foreground">Up to {maxFiles} images, {maxSizeMb} MB each. Images stay in your browser until submitted.</p><p id={`${id}-error`} role="alert" className="text-sm text-red-700">{error}</p>{files.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{files.map((file, index) => <li key={`${file.name}-${index}`} className="rounded-lg border p-2"><FilePreview file={file} /><p className="mt-1 truncate text-xs" title={file.name}>{file.name}</p><BossButton type="button" brandVariant="outline" disabled={disabled} className="mt-2" onClick={() => remove(index)} aria-label={`Remove ${file.name}`}>Remove</BossButton></li>)}</ul>}</div>;
}
function FilePreview({ file }: { file: File }) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <div className="relative aspect-video overflow-hidden rounded bg-muted"><Image src={url} alt={`Preview of ${file.name}`} fill unoptimized className="object-cover" /></div>;
}
