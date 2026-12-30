// Pure functies voor de opvolgpagina van de trainer: de URL lezen, links bouwen en
// trainingen in dagen, weken en blokken verdelen. Geen database of React, dus los te testen.
import type { BlockRange } from "@/lib/blocks";
import { addDays, daysBetween, formatDate, isValidISODate, startOfWeek, weekdayIndex } from "@/lib/dates";
import { firstMondayOfMonth } from "@/lib/import/dates";
import type { WorkoutStatus } from "@/lib/types";

export const VIEWS = [
  { value: "dag", label: "Dag" },
  { value: "week", label: "Week" },
  { value: "blok", label: "Blok" },
] as const;

export type View = (typeof VIEWS)[number]["value"];
export type FollowupQuery = { view: View; date: string; client: string | null };

/** Leest ?weergave=, ?datum= en ?client= uit de URL. Onbekende waarden vallen terug op de standaard. */
export function parseFollowup(params: Record<string, string | string[] | undefined>, today: string): FollowupQuery {
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  return {
    view: VIEWS.find((view) => view.value === text("weergave"))?.value ?? "week",
    date: isValidISODate(text("datum")) ? text("datum") : today,
    client: text("client") || null,
  };
}

/** base: de opvolgpagina zelf, of de pagina van één cliënt (dan staat de cliënt al in het pad). */
export function followupHref({ view, date, client }: FollowupQuery, base = "/trainer/opvolging"): string {
  const params = new URLSearchParams({ weergave: view, datum: date });
  if (client) params.set("client", client);
  return `${base}?${params}`;
}

/** De zeven dagen vanaf een maandag. */
export const daysOfWeek = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/** Een blok, of (zonder blokken) een maand: een naam met de maandagen van zijn weken. */
export type Period = { key: string; label: string; mondays: string[] };

/**
 * De periodes van een cliënt, nieuwste eerst. Met blokken van de trainer: die blokken
 * die al begonnen zijn. Anders de laatste maanden: een week hoort bij de maand van haar
 * maandag, net als in de rest van de app (zie blocks.ts).
 */
export function clientPeriods(blocks: BlockRange[], today: string, months = 3): Period[] {
  if (blocks.length > 0) {
    const started = blocks.filter((block) => block.start_date <= today);
    // Begint het eerste blok pas later? Toon dat dan alvast.
    return (started.length > 0 ? started : blocks.slice(0, 1))
      .toSorted((a, b) => b.start_date.localeCompare(a.start_date))
      .map((block) => ({
        key: `blok-${block.number}-${block.start_date}`,
        label: `Blok ${block.number}`,
        mondays: Array.from({ length: block.weeks }, (_, i) => addDays(block.start_date, i * 7)),
      }));
  }
  const periods: Period[] = [];
  let monday = startOfWeek(today);
  while (periods.length < months) {
    const [year, month] = monday.split("-").map(Number);
    const first = firstMondayOfMonth(year, month - 1);
    const mondays: string[] = [];
    for (let day = first; day.slice(0, 7) === first.slice(0, 7); day = addDays(day, 7)) mondays.push(day);
    periods.push({ key: first, label: formatDate(first, { month: "long", year: "numeric" }), mondays });
    monday = addDays(first, -7);
  }
  return periods;
}

type Session = { date: string; status: WorkoutStatus };
/** Het actieve schema: sinds wanneer, en op welke weekdagen (0 = maandag; null = geen vaste dag). */
export type SchemaInfo = { start: string; weekdays: (number | null)[] } | null;

/**
 * Hoeveel sessies deed de cliënt in deze week, en hoeveel waren er voorzien? Voorzien =
 * alles wat er staat (gedaan + gepland), of het aantal schemadagen als dat meer is. Het
 * schema telt enkel vanaf de week waarin het startte: wat ervoor gold, weten we niet.
 */
export function weekScore(sessions: Session[], monday: string, schema: SchemaInfo): { done: number; total: number } {
  const inWeek = sessions.filter((session) => startOfWeek(session.date) === monday);
  const fromSchema = schema && monday >= startOfWeek(schema.start) ? schema.weekdays.length : 0;
  return { done: inWeek.filter((session) => session.status === "completed").length, total: Math.max(inWeek.length, fromSchema) };
}

/** Staat er volgens het schema een vaste training op deze dag? Enkel voor vandaag en later (zie de pagina). */
export function isSchemaDay(date: string, schema: SchemaInfo): boolean {
  return schema !== null && date >= schema.start && schema.weekdays.includes(weekdayIndex(date));
}

/** Voorbij, bezig of nog te komen? */
export function weekPhase(monday: string, today: string): "voorbij" | "bezig" | "later" {
  const days = daysBetween(monday, today);
  return days < 0 ? "later" : days < 7 ? "bezig" : "voorbij";
}
