// Server Component: een voortgangsring in SVG. De omtrek van de cirkel is 100
// "eenheden" (pathLength), dus een streepje van 40 vult precies 40%.
// Versiering: zet de cijfers altijd ook als tekst erbij (children of ernaast).
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Ring({ value, children, className }: { value: number; children?: ReactNode; className?: string }) {
  const percent = Math.min(1, Math.max(0, value)) * 100;
  return (
    <span className={cn("relative inline-flex size-20 shrink-0 items-center justify-center", className)}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="3.5" className="stroke-current opacity-15" />
        {percent > 0 && (
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${percent} 100`}
            className="stroke-primary transition-[stroke-dasharray] duration-500"
          />
        )}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}
