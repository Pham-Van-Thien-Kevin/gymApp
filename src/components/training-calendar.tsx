// Server Component: een maandkalender in de historiek. Zo zie je meteen wannéér je
// trainde; tik op een dag om te zien wát je deed.
import Link from "next/link";
import { cn } from "@/lib/cn";
import { WEEKDAYS, addDays, formatDate, weekdayIndex } from "@/lib/dates";

type Row = { date: string; status: string; title?: string | null };

export function TrainingCalendar({
  month,
  today,
  rows,
  hrefs,
}: {
  /** Eerste dag van de maand, bv. "2026-12-01". */
  month: string;
  today: string;
  rows: Row[];
  /** Datum → link naar die training (enkel voor trainingen die in de lijst eronder staan). */
  hrefs: Record<string, string>;
}) {
  const days: string[] = [];
  for (let day = month; day.slice(0, 7) === month.slice(0, 7); day = addDays(day, 1)) days.push(day);
  const done = new Map(rows.filter((row) => row.status === "completed").map((row) => [row.date, row]));
  const label = formatDate(month, { month: "long", year: "numeric" });
  const count = days.filter((day) => done.has(day)).length;

  return (
    <section aria-label={label} className="rounded-2xl bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="font-semibold first-letter:uppercase">{label}</h3>
        <p className="text-sm text-chalk/60 tabular-nums">
          {count} {count === 1 ? "trainingsdag" : "trainingsdagen"}
        </p>
      </div>
      <div aria-hidden="true" className="mb-1 grid grid-cols-7 text-center text-xs text-chalk/60">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday.slice(0, 2).toLowerCase()}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-y-1">
        {days.map((day, index) => {
          const training = done.get(day);
          const href = hrefs[day];
          const number = formatDate(day, { day: "numeric" });
          const circle = cn(
            "mx-auto flex size-11 items-center justify-center rounded-full text-sm tabular-nums",
            training ? "bg-primary font-bold text-on-primary" : "text-chalk/60",
            day === today && "outline-2 outline-offset-1 outline-chalk/70",
          );
          const text = `${formatDate(day, { weekday: "long", day: "numeric", month: "long" })}: ${training?.title ?? "training"}`;
          return (
            // De eerste dag start in de juiste kolom (maandag = 1); de rest volgt vanzelf.
            <li key={day} aria-current={day === today ? "date" : undefined} style={index === 0 ? { gridColumnStart: weekdayIndex(day) + 1 } : undefined}>
              {training && href ? (
                <Link href={href} aria-label={text} title={text} className={cn(circle, "hover:bg-primary/85")}>
                  {number}
                </Link>
              ) : (
                <span className={circle} title={training ? text : undefined}>
                  {number}
                  {training && <span className="sr-only"> {training.title ?? "training"}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
