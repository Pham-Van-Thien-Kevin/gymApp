// Server Components: de widgets van de sporter. Kracht en Gewicht halen hun eigen data
// op en staan in <Suspense>: Home verschijnt meteen, die twee vullen zich daarna in.
import { Suspense } from "react";
import { getBodyMetrics, getLoggedExercises, getSetLogs } from "@/lib/data";
import { daysBetween, formatDate, relativeDays } from "@/lib/dates";
import { BIG_THREE, bigThreeLift } from "@/lib/exercises";
import { formatRpeTarget, upcomingProgramDays } from "@/lib/program";
import { buildProgressSeries, formatNumber, pickReferenceE1rm } from "@/lib/stats";
import type { ActiveAssignment } from "@/lib/types";
import { Skeleton } from "@/components/ui/layout";
import { Bar, Widget, WidgetGrid } from "./widget-grid";

const LIFT_NAMES = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };

export function MemberWidgets({ memberId, assignment, planned, today }: { memberId: string; assignment: ActiveAssignment | null; planned: string[]; today: string }) {
  const loading = <Skeleton className="h-full min-h-32 rounded-2xl" />;
  return (
    <WidgetGrid
      role="member"
      render={{
        volgende: () => <NextWidget assignment={assignment} planned={planned} today={today} />,
        blok: () => <BlockWidget block={assignment?.block ?? null} />,
        kracht: () => (
          <Suspense fallback={loading}>
            <StrengthWidget memberId={memberId} today={today} />
          </Suspense>
        ),
        gewicht: () => (
          <Suspense fallback={loading}>
            <WeightWidget memberId={memberId} today={today} />
          </Suspense>
        ),
      }}
    />
  );
}

function NextWidget({ assignment, planned, today }: { assignment: ActiveAssignment | null; planned: string[]; today: string }) {
  const next = assignment ? upcomingProgramDays(assignment.program.program_days, assignment.program, assignment.start_date, today)[0] : undefined;
  // Zonder vaste schemadag: de eerstvolgende geplande sessie van deze week (uit je sheet).
  const date = next?.date ?? planned.filter((day) => day > today).toSorted()[0];
  return (
    <Widget label="Volgende training" href="/app/schema" value={date ? <span className="first-letter:uppercase inline-block">{relativeDays(date, today)}</span> : "–"}>
      {next ? next.day.name : date ? formatDate(date, { weekday: "long", day: "numeric", month: "long" }) : "Geen vaste dag gepland"}
    </Widget>
  );
}

function BlockWidget({ block }: { block: ActiveAssignment["block"] }) {
  if (!block) {
    return (
      <Widget label="Blok" href="/app/schema" value="–">
        Je schema heeft geen blokopbouw
      </Widget>
    );
  }
  return (
    <Widget label="Blok" href="/app/schema" value={block.finished ? "Voltooid" : `Week ${block.week}/${block.weeks}`}>
      <Bar value={block.finished ? block.weeks : block.week} total={block.weeks} />
      {block.finished ? "Vraag je trainer een nieuw schema" : `Deze week RPE ${formatRpeTarget(block.rpe)}`}
    </Widget>
  );
}

async function StrengthWidget({ memberId, today }: { memberId: string; today: string }) {
  const exercises = (await getLoggedExercises(memberId)).filter((exercise) => bigThreeLift(exercise.name) !== null);
  const rows = await getSetLogs(memberId, exercises.map((exercise) => exercise.id));
  return (
    <Widget label="Geschat 1RM (kg)" href="/app/progress">
      {BIG_THREE.map((lift) => {
        const ids = exercises.filter((exercise) => bigThreeLift(exercise.name) === lift).map((exercise) => exercise.id);
        const series = buildProgressSeries(rows.filter((row) => ids.includes(row.exercise_id)));
        // Zelfde schatting als de voorstellen in de logger; te lang geleden → je laatste punt.
        const e1rm = (pickReferenceE1rm(series, today) ?? series.at(-1))?.e1rm;
        return (
          <span key={lift} className="flex items-baseline justify-between gap-2">
            {LIFT_NAMES[lift]}
            <span className="text-lg font-bold tabular-nums text-chalk">{e1rm ? formatNumber(e1rm, 0) : "–"}</span>
          </span>
        );
      })}
    </Widget>
  );
}

async function WeightWidget({ memberId, today }: { memberId: string; today: string }) {
  const metrics = await getBodyMetrics(memberId); // oud → nieuw
  const last = metrics.at(-1);
  if (!last) {
    return (
      <Widget label="Lichaamsgewicht" href="/app/progress" value="–">
        Nog niet gelogd
      </Widget>
    );
  }
  // Vergelijken met een meting van minstens vier weken eerder: van dag op dag schommelt het te veel.
  const before = metrics.findLast((metric) => daysBetween(metric.date, last.date) >= 28);
  const change = before ? last.weight - before.weight : null;
  return (
    <Widget label="Lichaamsgewicht" href="/app/progress" value={`${formatNumber(last.weight)} kg`}>
      {change !== null && before ? `${change > 0 ? "+" : change < 0 ? "−" : "±"}${formatNumber(Math.abs(change))} kg sinds ${formatDate(before.date)}` : `Gemeten ${relativeDays(last.date, today)}`}
    </Widget>
  );
}
