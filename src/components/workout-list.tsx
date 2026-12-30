// Server Component: een lijst trainingen als links. Gebruikt door de
// historiek (member) en de cliëntdetailpagina (trainer), met een eigen hrefBase.
import Link from "next/link";
import { Badge, EmptyState } from "@/components/ui/layout";
import { DateTile } from "@/components/ui/date-tile";
import { formatWeekRange, groupByBlockWeek, isExpiredBlock, type BlockRange } from "@/lib/blocks";
import { formatDate, relativeDays } from "@/lib/dates";
import type { WorkoutListItem } from "@/lib/types";

export function WorkoutList({
  workouts,
  hrefBase,
  emptyText = "Nog geen trainingen gelogd.",
  currentBlock = null,
  byWeek = false,
  byMonth = false,
  blocks = [],
}: {
  workouts: WorkoutListItem[];
  hrefBase: string;
  emptyText?: string;
  /** Je huidige blok: geplande sessies uit een ouder blok tonen we als "Verlopen". */
  currentBlock?: string | null;
  /** Opdelen per blokweek uit de sheet ("Augustus 2026 · Week 4"), zoals de trainer het plant. */
  byWeek?: boolean;
  /** Opdelen per kalendermaand, met de maand als tussentitel. */
  byMonth?: boolean;
  /** Blokken van de trainer: een training daarin heet "Blok 1 · Week 2" in plaats van de maand. */
  blocks?: BlockRange[];
}) {
  if (workouts.length === 0) return <EmptyState title={emptyText} />;

  if (byMonth) {
    const months = [...new Set(workouts.map((workout) => workout.date.slice(0, 7)))];
    return (
      <div className="flex flex-col gap-6">
        {months.map((month) => (
          <section key={month}>
            <h3 className="mb-2 font-semibold first-letter:uppercase">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</h3>
            <Rows workouts={workouts.filter((workout) => workout.date.startsWith(month))} hrefBase={hrefBase} currentBlock={currentBlock} />
          </section>
        ))}
      </div>
    );
  }

  if (!byWeek) return <Rows workouts={workouts} hrefBase={hrefBase} currentBlock={currentBlock} />;

  // groupByBlockWeek verwacht sheetTab (zoals in blocks.ts); de lijst heeft sheet_tab uit de database.
  const weeks = groupByBlockWeek(workouts.map((workout) => ({ ...workout, sheetTab: workout.sheet_tab })), blocks);
  return (
    <div className="flex flex-col gap-6">
      {weeks.map((week) => {
        // "Blok 1" als de week in een blok van de trainer valt, anders de maand ("oktober 2026").
        const name =
          week.block !== null
            ? `Blok ${week.block}`
            : formatDate(`${week.year}-${String(week.month + 1).padStart(2, "0")}-01`, { month: "long", year: "numeric" });
        const days = formatWeekRange(week.monday);
        const done = week.items.filter((workout) => workout.status === "completed").length;
        return (
          <section key={week.key} aria-label={`${name}, week ${week.week}, ${days}`}>
            <h3 className="mb-2 flex items-baseline justify-between gap-3 text-sm">
              <span>
                <span className="font-semibold">
                  <span className="capitalize">{name}</span> · Week {week.week}
                </span>
                <span className="ml-2 text-chalk/60 tabular-nums">{days}</span>
              </span>
              <span className="text-chalk/60 tabular-nums">
                {done}/{week.items.length} gedaan
              </span>
            </h3>
            <Rows workouts={week.items} hrefBase={hrefBase} currentBlock={currentBlock} />
          </section>
        );
      })}
    </div>
  );
}

function Rows({ workouts, hrefBase, currentBlock }: { workouts: WorkoutListItem[]; hrefBase: string; currentBlock: string | null }) {
  return (
    <ul className="divide-y divide-tint/10 rounded-2xl bg-card px-4">
      {workouts.map((workout) => (
        <li key={workout.id}>
          <Link
            href={`${hrefBase}/${workout.id}`}
            className="group flex min-h-16 items-center gap-4 py-3"
          >
            <DateTile date={workout.date} trained={workout.status === "completed"} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold group-hover:underline">{workout.title ?? "Training"}</p>
              <p className="text-sm text-chalk/60">
                {relativeDays(workout.date)} · {workout.exercise_count} {workout.exercise_count === 1 ? "oefening" : "oefeningen"}
                {workout.duration_minutes ? ` · ${workout.duration_minutes} min` : ""}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-1">
              {workout.status === "planned" && <Badge>{isExpiredBlock(workout.sheet_tab, currentBlock) ? "Verlopen" : "Nog te doen"}</Badge>}
              {workout.import_batch_id && <Badge>Import</Badge>}
              {workout.feedback_count > 0 && <Badge strong>Feedback</Badge>}
            </div>
            <span aria-hidden="true" className="text-chalk/60 group-hover:text-chalk">
              →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
