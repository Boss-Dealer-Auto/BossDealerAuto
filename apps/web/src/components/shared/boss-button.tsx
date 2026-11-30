import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

type BossButtonProps = ComponentProps<typeof Button> & {
  brandVariant?: "primary" | "secondary" | "outline";
  loading?: boolean;
};

export function BossButton({ brandVariant = "primary", loading = false, disabled, className, children, ...props }: BossButtonProps) {
  const styles = {
    primary: "bg-brand-blue text-white hover:bg-brand-navy",
    secondary: "bg-brand-yellow text-black hover:bg-yellow-400",
    outline: "border-brand-blue bg-transparent text-brand-blue hover:bg-brand-blue hover:text-white",
  };
  return <Button variant="outline" className={cn("min-h-10 px-4 focus-visible:ring-brand-blue/50", styles[brandVariant], className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
    {loading && <LoaderCircle aria-hidden="true" className="animate-spin" />}{children}
  </Button>;
}
