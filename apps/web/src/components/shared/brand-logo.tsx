import Image from "next/image";

export function BrandLogo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return <span className="inline-flex items-center gap-2.5">
    <Image src="/boss-dealer-logo.png" alt="" width={40} height={40} className={compact ? "h-9 w-9 object-contain" : "h-10 w-10 object-contain"} priority />
    <span className={`font-extrabold tracking-tight ${compact ? "text-sm" : "text-lg"} ${light ? "text-white" : "text-brand-navy"}`}>
      BOSS DEALER<span className={`block text-[10px] font-semibold tracking-[.2em] ${light ? "text-blue-200" : "text-brand-blue"}`}>DRIVE ASSURED</span>
    </span>
  </span>;
}
