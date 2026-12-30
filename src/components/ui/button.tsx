// De knop van shadcn/ui (op basis van Base UI), met de maten van deze app: elke
// knop is minstens 44px hoog, een comfortabel tikdoel op mobiel (WCAG 2.5.5).
// Geen "use client" hier: zo kan een Server Component buttonVariants() aanroepen.
import Link from "next/link";
import type { ComponentProps } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

// cva = "class variance authority": één functie die per variant en maat de juiste
// classes teruggeeft. buttonVariants({ variant: "ghost", size: "sm" }) → "…".
export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold tracking-tight transition select-none active:scale-[0.97] " +
    "disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        secondary: "bg-secondary text-secondary-foreground hover:bg-tint/20",
        outline: "border border-input text-foreground hover:bg-muted",
        ghost: "text-chalk/80 hover:bg-muted hover:text-foreground aria-expanded:bg-muted",
        destructive: "bg-destructive/10 text-destructive hover:underline underline-offset-4",
      },
      size: {
        default: "min-h-12 px-5 text-base",
        sm: "min-h-11 px-3 text-sm",
        lg: "min-h-14 px-6 text-lg",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type Variants = VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonPrimitive.Props & Variants) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

/** Een link die eruitziet als een knop. Het blijft een <a>: hij navigeert, hij voert niets uit. */
export function ButtonLink({ className, variant, size, ...props }: Omit<ComponentProps<typeof Link>, "className"> & Variants & { className?: string }) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
