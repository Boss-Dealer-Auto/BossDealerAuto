import type { ReactNode } from "react";
import { AccountNavigation } from "@/components/customer/account-navigation";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-site-canvas text-brand-navy">
      <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-9 lg:py-10">
        <AccountNavigation />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
