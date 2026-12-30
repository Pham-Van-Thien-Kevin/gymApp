"use client";
// Client Component: markeert de actieve link op basis van de URL in de browser.
// Twee varianten: een zijbalk op desktop en een tabbalk onderaan op gsm en
// tablet, binnen bereik van je duim (zoals in de gebruikersapp).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/trainer", label: "Cliënten" },
  { href: "/trainer/programs", label: "Schema's" },
  { href: "/trainer/exercises", label: "Oefeningen" },
  { href: "/trainer/rpe", label: "RPE" },
];

export function TrainerNav({ variant }: { variant: "side" | "bottom" }) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/trainer"
      ? pathname === "/trainer" || pathname.startsWith("/trainer/clients")
      : pathname.startsWith(href);

  if (variant === "bottom") {
    return (
      <nav aria-label="Trainermenu" className="fixed inset-x-0 bottom-0 z-30 border-t border-chalk/15 bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-4">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center text-xs font-semibold",
                  isActive(item.href) ? "text-primary" : "text-chalk/60",
                )}
              >
                <span aria-hidden="true" className={cn("mb-1 h-0.5 w-5", isActive(item.href) ? "bg-primary" : "bg-transparent")} />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="Trainermenu" className="hidden px-3 lg:block">
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-lg px-3 font-medium whitespace-nowrap",
                isActive(item.href) ? "bg-primary text-on-primary" : "text-chalk/70 hover:bg-chalk/10 hover:text-chalk",
              )}
            >
              {item.label === "RPE" ? "RPE-calculator" : item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
