"use client";
// Client Component: filters voor de historiek. De filters staan in de URL
// (?filter=gedaan&oefening=...), zodat de Server Component de juiste trainingen
// ophaalt en elke gefilterde lijst een deelbare link is. De knoppen zijn gewone
// links; enkel de keuzelijst met oefeningen heeft JavaScript nodig om te navigeren.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/cn";
import { HISTORY_FILTERS, historyHref, type HistoryFilter } from "@/lib/history";

export function HistoryFilters({
  base,
  filter,
  exercise,
  exercises,
  extra = {},
  showNoFeedback = false,
}: {
  base: string;
  filter: HistoryFilter;
  exercise: string | null;
  exercises: { id: string; name: string; count: number }[];
  /** Vaste parameters van de pagina, bv. { tab: "historiek" }. */
  extra?: Record<string, string>;
  /** "Zonder feedback" is vooral nuttig voor de trainer. */
  showNoFeedback?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const options = HISTORY_FILTERS.filter((option) => showNoFeedback || option.value !== "zonder-feedback");
  const filtered = filter !== "alles" || exercise !== null;

  return (
    <div className="mb-5 flex flex-col gap-3">
      {/* Horizontaal scrollen op een smalle gsm in plaats van op twee rijen te breken. */}
      <nav aria-label="Filter trainingen" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {options.map((option) => {
            const active = option.value === filter;
            return (
              <li key={option.value}>
                <Link
                  href={historyHref(base, { filter: option.value, exercise }, extra)}
                  aria-current={active ? "page" : undefined}
                  scroll={false}
                  className={cn(
                    "flex min-h-10 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap",
                    active ? "bg-primary text-on-primary" : "border border-chalk/30 text-chalk/80 hover:border-chalk hover:text-chalk",
                  )}
                >
                  {option.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {exercises.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="history-exercise" className="text-sm text-chalk/70">
            Oefening
          </label>
          <select
            id="history-exercise"
            className="field max-w-xs flex-1"
            value={exercise ?? ""}
            onChange={(event) =>
              startTransition(() =>
                router.replace(historyHref(base, { filter, exercise: event.target.value || null }, extra), { scroll: false }),
              )
            }
          >
            <option value="">Alle oefeningen</option>
            {exercises.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name} ({option.count}×)
              </option>
            ))}
          </select>
          {isPending && (
            <span role="status" className="text-sm text-chalk/60">
              Laden…
            </span>
          )}
          {filtered && (
            <Link href={historyHref(base, {}, extra)} scroll={false} className="inline-flex min-h-10 items-center text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
              Filters wissen
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** Vorige/volgende pagina, met de filters behouden. */
export function HistoryPagination({
  base,
  filter,
  exercise,
  page,
  pages,
  extra = {},
}: {
  base: string;
  filter: HistoryFilter;
  exercise: string | null;
  page: number;
  pages: number;
  extra?: Record<string, string>;
}) {
  if (pages <= 1) return null;
  const link = "flex min-h-10 items-center rounded-lg border border-chalk/40 px-3 text-sm font-semibold hover:border-chalk hover:bg-chalk/10";
  return (
    <nav aria-label="Paginering" className="mt-6 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link href={historyHref(base, { filter, exercise, page: page - 1 }, extra)} className={link}>
          ← Nieuwer
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-chalk/60">
        Pagina {page} van {pages}
      </p>
      {page < pages ? (
        <Link href={historyHref(base, { filter, exercise, page: page + 1 }, extra)} className={link}>
          Ouder →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
