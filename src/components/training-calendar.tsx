// Server Component: een maandkalender in de historiek. Zo zie je meteen wannéér je
// trainde; tik op een dag om te zien wát je deed.
import Link from "next/link";
import { cn } from "@/lib/cn";
import { WEEKDAYS, addDays, formatDate, weekdayIndex } from "@/lib/dates";

export function TrainingCalendar({
  month,
  today,
  workouts,
  hrefBase,
}: {
  /** Eerste dag van de maand, bv. "2026-12-01". */
  month: string;
  today: string;
  /** Gedane trainingen, van nieuw naar oud. Andere maanden mogen erbij zitten. */
  workouts: { id: string; date: string; title: string | null }[];
  hrefBase: string;
}) {
  const days: string[] = [];
  for (let day = month; day.slice(0, 7) === month.slice(0, 7); day = addDays(day, 1)) days.push(day);
  // Dag → training. Twee op één dag? Door de omgekeerde volgorde wint de recentste.
  const done = new Map(workouts.toReversed().map((workout) => [workout.date, workout]));
  const label = formatDate(month, { month: "long", year: "numeric" });
  const count = days.filter((day) => done.has(day)).length;

  return (
    <section aria-label={label} className="rounded-2xl bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="font-semibold first-letter:uppercase">{label}</h3>
        <p className="flex items-center gap-2 text-sm text-chalk/70 tabular-nums">
          {/* Meteen de legende: deze kleur = getraind. */}
          <span aria-hidden="true" className="size-3 rounded-full bg-primary" />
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
              {training ? (
                <Link href={`${hrefBase}/${training.id}`} aria-label={text} title={text} className={cn(circle, "hover:bg-primary/85")}>
                  {number}
                </Link>
              ) : (
                <span className={circle}>{number}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
