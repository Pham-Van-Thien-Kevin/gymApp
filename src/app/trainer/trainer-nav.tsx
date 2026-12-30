"use client";
// Client Component: de links in de zijbalk op desktop. usePathname() leest de
// huidige URL, zodat de actieve link gemarkeerd wordt. Op gsm en tablet staan
// dezelfde links in het zijmenu (src/components/nav/mobile-menu.tsx).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isActive } from "@/components/nav/items";
import { cn } from "@/lib/cn";

export function TrainerNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Trainermenu" className="px-3">
      <ul className="flex flex-col gap-1">
        {NAV_ITEMS.trainer.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium whitespace-nowrap",
                  active ? "bg-primary text-on-primary" : "text-chalk/70 hover:bg-chalk/10 hover:text-chalk",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
