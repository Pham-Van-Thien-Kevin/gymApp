"use client";
// Client Component: kiezen welke widgets je ziet. De keuze gaat in een cookie;
// router.refresh() laat de server de pagina opnieuw maken met die keuze.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontalIcon } from "lucide-react";
import type { Role } from "@/lib/roles";
import { widgetCookie, WIDGETS } from "@/lib/widgets";
import { buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Buiten de component: een cookie schrijven is een neveneffect, geen onderdeel van het renderen. */
function saveHidden(role: Role, hidden: string[]) {
  document.cookie = `${widgetCookie(role)}=${hidden.join(".")}; path=/; max-age=31536000; samesite=lax`;
}

export function WidgetPicker({ role, hidden: initial }: { role: Role; hidden: string[] }) {
  const router = useRouter();
  const [hidden, setHidden] = useState(initial);

  function toggle(id: string, show: boolean) {
    const next = show ? hidden.filter((item) => item !== id) : [...hidden, id];
    setHidden(next);
    saveHidden(role, next);
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "sm" })}>
        <SlidersHorizontalIcon aria-hidden="true" />
        Aanpassen
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {WIDGETS[role].map(({ id, label }) => (
          <DropdownMenuCheckboxItem key={id} checked={!hidden.includes(id)} onCheckedChange={(checked) => toggle(id, checked)} className="min-h-11 pl-3 text-base">
            {label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
