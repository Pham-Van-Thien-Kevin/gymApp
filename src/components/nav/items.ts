// Eén lijst met links per rol. Het zijmenu op gsm, de links bovenaan (sporter)
// en de zijbalk (trainer) lezen allemaal hieruit: een pagina toevoegen doe je hier.
import {
  CalculatorIcon,
  CalendarCheckIcon,
  ChartLineIcon,
  ClipboardCheckIcon,
  ClipboardListIcon,
  DumbbellIcon,
  FileDownIcon,
  HistoryIcon,
  HouseIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavArea = "member" | "trainer";

export const NAV_ITEMS: Record<NavArea, NavItem[]> = {
  member: [
    { href: "/app", label: "Home", icon: HouseIcon },
    { href: "/app/log", label: "Training loggen", icon: DumbbellIcon },
    { href: "/app/schema", label: "Schema", icon: ClipboardListIcon },
    { href: "/app/progress", label: "Progressie", icon: ChartLineIcon },
    { href: "/app/history", label: "Historiek", icon: HistoryIcon },
    { href: "/app/checkin", label: "Check-in", icon: ClipboardCheckIcon },
    { href: "/app/rpe", label: "RPE-calculator", icon: CalculatorIcon },
    { href: "/app/import", label: "Importeren", icon: FileDownIcon },
  ],
  trainer: [
    { href: "/trainer", label: "Cliënten", icon: UsersIcon },
    { href: "/trainer/opvolging", label: "Opvolging", icon: CalendarCheckIcon },
    { href: "/trainer/programs", label: "Schema's", icon: ClipboardListIcon },
    { href: "/trainer/exercises", label: "Oefeningen", icon: DumbbellIcon },
    { href: "/trainer/rpe", label: "RPE-calculator", icon: CalculatorIcon },
  ],
};

/** Pagina's die onder een andere link in het menu horen. */
const BELONGS_TO: Record<string, string> = { "/trainer/clients": "/trainer", "/app/week": "/app/history" };

const isUnder = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Is dit de pagina waar je nu bent? De startpagina's /app en /trainer tellen enkel exact. */
export function isActive(pathname: string, href: string) {
  const parent = Object.entries(BELONGS_TO).find(([path]) => isUnder(pathname, path))?.[1];
  if (parent) return parent === href;
  return href === "/app" || href === "/trainer" ? pathname === href : isUnder(pathname, href);
}
