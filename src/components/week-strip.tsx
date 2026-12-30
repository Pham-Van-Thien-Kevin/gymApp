// Server Component: de zeven dagen van deze week in één blik: getraind, gepland of vrij.
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { addDays, formatDate, startOfWeek } from "@/lib/dates";

export function WeekStrip({ today, done, planned }: { today: string; done: string[]; planned: string[] }) {
  const monday = startOfWeek(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label="Deze week">
      {days.map((day) => {
        const isDone = done.includes(day);
        const isPlanned = !isDone && planned.includes(day);
        const status = isDone ? "getraind" : isPlanned ? "gepland" : "geen training";
        return (
          <li key={day} aria-current={day === today ? "date" : undefined} className="flex flex-col items-center gap-1.5">
            <span aria-hidden="true" className={cn("text-xs", day === today ? "font-bold" : "text-chalk/60")}>
              {formatDate(day, { weekday: "short" })}
            </span>
            {/* Vinkje = getraind, streepjesrand = gepland, onderlijn = vandaag: geen betekenis enkel in kleur. */}
            <span
              aria-hidden="true"
              className={cn(
                "flex size-10 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                isDone ? "bg-primary text-on-primary" : isPlanned ? "border-2 border-dashed border-input" : "bg-tint/10 text-chalk/70",
              )}
            >
              {isDone ? <CheckIcon className="size-5" strokeWidth={3} /> : formatDate(day, { day: "numeric" })}
            </span>
            <span aria-hidden="true" className={cn("h-1 w-4 rounded-full", day === today && "bg-chalk")} />
            <span className="sr-only">
              {formatDate(day, { weekday: "long", day: "numeric", month: "long" })}: {status}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
