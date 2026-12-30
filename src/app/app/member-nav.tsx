"use client";
// Client Component: de links bovenaan voor de sporter, vanaf tablet. Op gsm staat
// alles in het zijmenu (zie src/components/nav/mobile-menu.tsx). usePathname()
// leest de huidige URL, zodat de actieve link gemarkeerd wordt.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDownIcon } from "lucide-react";
import { NAV_ITEMS, isActive } from "@/components/nav/items";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";

// Acht links naast elkaar passen niet in de kopbalk: de eerste vier staan er,
// de rest zit achter "Meer".
const primary = NAV_ITEMS.member.slice(0, 4);
const more = NAV_ITEMS.member.slice(4);

const linkClass = (active: boolean) =>
  cn(
    "flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-medium whitespace-nowrap",
    active ? "bg-primary text-on-primary" : "text-chalk/70 hover:bg-chalk/10 hover:text-chalk",
  );

export function MemberNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Hoofdmenu">
      <ul className="flex gap-1">
        {primary.map((item) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined} className={linkClass(isActive(pathname, item.href))}>
              {item.href === "/app/log" ? "Loggen" : item.label}
            </Link>
          </li>
        ))}
        <li>
          <DropdownMenu>
            <DropdownMenuTrigger className={linkClass(more.some((item) => isActive(pathname, item.href)))}>
              Meer <ChevronDownIcon aria-hidden="true" className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {more.map(({ href, label, icon: Icon }) => (
                // render: het menu-item is een echte link, dus openen in een nieuw tabblad werkt ook.
                <DropdownMenuItem
                  key={href}
                  render={<Link href={href} aria-current={isActive(pathname, href) ? "page" : undefined} />}
                  className={cn("min-h-11 gap-3 px-3 text-base", isActive(pathname, href) && "font-bold")}
                >
                  <Icon aria-hidden="true" />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      </ul>
    </nav>
  );
}
