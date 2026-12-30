"use client";
// Client Component: het zijmenu op gsm. De Sheet van shadcn/ui is een dialoog:
// de focus blijft erin, Esc of een tik ernaast sluit hem, en daarna staat de
// focus terug op de menuknop. usePathname() markeert de huidige pagina.
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { NAV_ITEMS, isActive, type NavArea } from "./items";

export function MobileMenu({ area }: { area: NavArea }) {
  const pathname = usePathname();
  // Zelf bijhouden of het menu open is: zo kunnen we het sluiten na een keuze.
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {/* render: de trigger wordt onze eigen Button, met het gedrag van de Sheet erbij. */}
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Menu openen" />}>
        <MenuIcon aria-hidden="true" className="size-6" />
      </SheetTrigger>
      <SheetContent side="left" className="gap-0 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
        <SheetHeader className="min-h-17 justify-center">
          <SheetTitle className="text-lg font-bold">Menu</SheetTitle>
        </SheetHeader>
        <nav aria-label="Hoofdmenu" className="px-2 pb-4">
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS[area].map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-13 items-center gap-4 rounded-lg px-4 text-base font-semibold",
                      active ? "bg-primary text-on-primary" : "hover:bg-chalk/10",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
