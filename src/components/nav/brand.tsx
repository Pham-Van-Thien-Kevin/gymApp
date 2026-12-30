// Server Component: de appnaam met het gekleurde blokje, overal hetzelfde.
import { APP_NAME } from "@/lib/config";
import { cn } from "@/lib/cn";

export function Brand({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm font-bold uppercase tracking-[0.3em] whitespace-nowrap", className)}>
      <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-[3px] bg-primary align-middle" />
      {APP_NAME}
    </p>
  );
}
