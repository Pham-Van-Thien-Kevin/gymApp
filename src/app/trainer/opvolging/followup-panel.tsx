// Server Component: kiezen tussen Dag, Week en Blok, met pijltjes naar de vorige en
// volgende. Staat op de opvolgpagina (alle cliënten) en bovenaan elke cliëntpagina.
// Alles zijn gewone links: de keuze staat in de URL, er is geen state in de browser.
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { formatWeekRange } from "@/lib/blocks";
import { cn } from "@/lib/cn";
import { addDays, formatDate, relativeDays, startOfWeek } from "@/lib/dates";
import { VIEWS, daysOfWeek, followupHref, type FollowupQuery } from "@/lib/followup";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/layout";
import { SEGMENT, SEGMENTS } from "@/components/ui/segments";
import { BlockView, DayView, WeekView, type ClientData, type LinkTo } from "./views";

export function FollowupPanel({ query, clients, today, base }: { query: FollowupQuery; clients: ClientData[]; today: string; /** Adres van de cliëntpagina; leeg = de opvolgpagina. */ base?: string }) {
  const { view, date } = query;
  const monday = startOfWeek(date);
  const step = view === "week" ? 7 : 1;
  const isNow = view === "dag" ? date === today : monday === startOfWeek(today);
  const heading =
    view === "dag"
      ? formatDate(date, { weekday: "long", day: "numeric", month: "long" })
      : view === "week"
        ? `Week van ${formatWeekRange(monday)}`
        : query.client || base
          ? "Alle blokken"
          : "Huidig blok";
  const here = (change: Partial<FollowupQuery>) => followupHref({ ...query, ...change }, base);
  // Vanuit een kaart spring je naar een dag of week van díe cliënt.
  const linkTo: LinkTo = (client, target, day) => followupHref({ view: target, date: day, client: base ? null : client }, base);
  // Op de cliëntpagina staat de naam al bovenaan.
  const shared = { clients, today, linkTo, named: !base };

  return (
    <div>
      <nav aria-label="Weergave" className={cn(SEGMENTS, "mb-4 grid-cols-3 lg:max-w-md")}>
        {VIEWS.map(({ value, label }) => (
          <Link
            key={value}
            href={here({ view: value })}
            // De pagina springt niet terug naar boven als je van weergave wisselt.
            scroll={false}
            aria-current={view === value ? "page" : undefined}
            className={cn(SEGMENT, view === value && "bg-primary text-on-primary hover:bg-primary/85")}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="mb-4 flex min-h-11 items-center gap-1">
        <h2 className="min-w-0 flex-1 text-xl font-bold tracking-tight first-letter:uppercase">
          {heading}
          {view === "dag" && <span className="ml-2 text-base font-normal text-chalk/60">{relativeDays(date, today)}</span>}
        </h2>
        {view !== "blok" && (
          <>
            {!isNow && (
              <Link href={here({ date: today })} scroll={false} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                {view === "dag" ? "Vandaag" : "Deze week"}
              </Link>
            )}
            <Link
              href={here({ date: addDays(date, -step) })}
              scroll={false}
              aria-label={view === "dag" ? "Vorige dag" : "Vorige week"}
              className={buttonVariants({ variant: "secondary", size: "icon" })}
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Link>
            <Link
              href={here({ date: addDays(date, step) })}
              scroll={false}
              aria-label={view === "dag" ? "Volgende dag" : "Volgende week"}
              className={buttonVariants({ variant: "secondary", size: "icon" })}
            >
              <ChevronRightIcon aria-hidden="true" />
            </Link>
          </>
        )}
      </div>

      {view === "dag" && (
        <>
          <Card className="mb-4 p-2 sm:p-2">
            <ol className="grid grid-cols-7 gap-1" aria-label="Dagen van deze week">
              {daysOfWeek(monday).map((day) => (
                <li key={day}>
                  <Link
                    href={here({ date: day })}
                    scroll={false}
                    aria-current={day === date ? "date" : undefined}
                    aria-label={formatDate(day, { weekday: "long", day: "numeric", month: "long" })}
                    className={cn(
                      "flex min-h-14 flex-col items-center justify-center rounded-lg text-sm",
                      day === date ? "bg-primary font-bold text-on-primary" : "hover:bg-tint/10",
                    )}
                  >
                    <span className="text-xs">{formatDate(day, { weekday: "short" })}</span>
                    <span className={cn("tabular-nums", day === today && "underline underline-offset-4")}>{formatDate(day, { day: "numeric" })}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
          <DayView {...shared} date={date} />
        </>
      )}
      {view === "week" && <WeekView {...shared} monday={monday} />}
      {view === "blok" && <BlockView {...shared} />}
    </div>
  );
}
