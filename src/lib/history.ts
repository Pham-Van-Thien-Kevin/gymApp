// Pure functies voor het herbekijken van trainingen: filters in de URL lezen,
// links met die filters bouwen en een oefening vergelijken met de vorige keer.
// Geen database of React hier, zodat alles los te testen is.
import { addDays, isValidISODate } from "@/lib/dates";
import { formatNumber } from "@/lib/stats";

export const HISTORY_FILTERS = [
  { value: "alles", label: "Alles" },
  { value: "gedaan", label: "Gedaan" },
  { value: "gepland", label: "Nog te doen" },
  { value: "feedback", label: "Met feedback" },
  { value: "zonder-feedback", label: "Zonder feedback" },
] as const;

export type HistoryFilter = (typeof HISTORY_FILTERS)[number]["value"];

export type HistoryQuery = {
  filter: HistoryFilter;
  /** Enkel trainingen met deze oefening (uuid), of null voor alle. */
  exercise: string | null;
  page: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Leest ?filter=, ?oefening= en ?pagina= uit de URL; onbekende waarden vallen terug op de standaard. */
export function parseHistoryQuery(params: Record<string, string | string[] | undefined>): HistoryQuery {
  const filter = first(params.filter);
  const exercise = first(params.oefening);
  const page = Math.floor(Number(first(params.pagina)));
  return {
    filter: HISTORY_FILTERS.some((option) => option.value === filter) ? (filter as HistoryFilter) : "alles",
    exercise: exercise && UUID.test(exercise) ? exercise : null,
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

/**
 * Link naar de historiek met deze filters. Standaardwaarden laten we weg, zodat
 * de gewone link kort blijft (/app/history in plaats van ?filter=alles&pagina=1).
 * `extra` zijn vaste parameters van de pagina zelf, zoals ?tab=historiek bij de trainer.
 */
export function historyHref(base: string, query: Partial<HistoryQuery>, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(extra);
  if (query.filter && query.filter !== "alles") params.set("filter", query.filter);
  if (query.exercise) params.set("oefening", query.exercise);
  if (query.page && query.page > 1) params.set("pagina", String(query.page));
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}

/**
 * Welke maand toont de kalender? Die uit ?maand=2026-10, en anders de maand van je
 * laatste training: na een pauze zie je zo geen lege kalender. Nooit in de toekomst.
 * Geeft de eerste dag van de maand terug.
 */
export function calendarMonth(asked: string | string[] | undefined, lastTraining: string | undefined, today: string): string {
  const value = first(asked);
  const valid = value && isValidISODate(`${value}-01`) && value <= today.slice(0, 7);
  return `${valid ? value : (lastTraining ?? today).slice(0, 7)}-01`;
}

/** De eerste dag van de vorige (-1) of volgende (+1) maand. */
export function stepMonth(month: string, step: -1 | 1): string {
  // 31 dagen na de 1e zit je altijd in de volgende maand, 1 dag ervoor altijd in de vorige.
  return `${addDays(month, step === 1 ? 31 : -1).slice(0, 7)}-01`;
}

type SimpleSet = { reps: number | null; weight: number | null };

/** De zwaarste set (bij gelijk gewicht: de meeste reps). Sets zonder gewicht tellen niet mee. */
export function topSet(sets: SimpleSet[]): { weight: number; reps: number } | null {
  let best: { weight: number; reps: number } | null = null;
  for (const set of sets) {
    if (set.weight === null || set.weight <= 0) continue;
    const reps = set.reps ?? 0;
    if (!best || set.weight > best.weight || (set.weight === best.weight && reps > best.reps)) {
      best = { weight: set.weight, reps };
    }
  }
  return best;
}

export type SetComparison = { trend: "up" | "down" | "same"; text: string };

/**
 * Vergelijkt de zwaarste set met die van de vorige keer: eerst het gewicht,
 * bij hetzelfde gewicht de reps. Geeft null als er niets te vergelijken valt.
 */
export function compareTopSets(current: SimpleSet[], previous: SimpleSet[]): SetComparison | null {
  const now = topSet(current);
  const before = topSet(previous);
  if (!now || !before) return null;
  const weightDiff = now.weight - before.weight;
  if (weightDiff !== 0) {
    return { trend: weightDiff > 0 ? "up" : "down", text: `${weightDiff > 0 ? "+" : "−"}${formatNumber(Math.abs(weightDiff), 2)} kg` };
  }
  const repsDiff = now.reps - before.reps;
  if (repsDiff !== 0) {
    const reps = Math.abs(repsDiff);
    return { trend: repsDiff > 0 ? "up" : "down", text: `${repsDiff > 0 ? "+" : "−"}${reps} ${reps === 1 ? "rep" : "reps"}` };
  }
  return { trend: "same", text: "gelijk" };
}

/**
 * Sets kort samengevat: "3 × 5 @ 140 kg" als ze allemaal gelijk zijn,
 * anders "140×5 · 142,5×3 · 145×1". Zonder gewicht enkel de reps.
 */
export function summarizeSets(sets: SimpleSet[]): string {
  if (sets.length === 0) return "–";
  const label = (set: SimpleSet) =>
    set.weight !== null ? `${formatNumber(set.weight, 2)}×${set.reps ?? "?"}` : `${set.reps ?? "?"} reps`;
  const allSame = sets.every((set) => set.weight === sets[0].weight && set.reps === sets[0].reps);
  if (allSame && sets.length > 1) {
    const { reps, weight } = sets[0];
    return weight !== null ? `${sets.length} × ${reps ?? "?"} @ ${formatNumber(weight, 2)} kg` : `${sets.length} × ${reps ?? "?"}`;
  }
  return sets.map(label).join(" · ");
}
