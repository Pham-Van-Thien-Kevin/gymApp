"use client";
// Client Component: het tandwiel naar Instellingen. usePathname() markeert het
// als je op die pagina bent.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SettingsIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function SettingsLink({ href }: { href: string }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-label="Instellingen"
      aria-current={active ? "page" : undefined}
      className={cn(buttonVariants({ variant: "ghost", size: "icon" }), active && "bg-chalk/10 text-chalk")}
    >
      <SettingsIcon aria-hidden="true" />
    </Link>
  );
}
