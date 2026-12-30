"use client";
// Client Component: stats van één oefening, wat je vandaag al deed plus je vorige
// keer en je record. Opent met de grafiekknop in de kop van een oefening, in een
// Sheet (shadcn/ui) die van onderaan het scherm komt, dicht bij je duim.
import { useState } from "react";
import { ChartColumnIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatDate } from "@/lib/dates";
import { formatLoad, formatNumber } from "@/lib/stats";
import type { LiftStats, PreviousPerformance } from "@/lib/types";

/** Een gelogde set als getallen; null waar niets is ingevuld. */
export type LoggedSet = { reps: number | null; weight: number | null; e1rm: number | null; done: boolean };

export function ExerciseStats({
  name,
  sets,
  previous,
  stats,
}: {
  name: string;
  sets: LoggedSet[];
  previous: PreviousPerformance | undefined;
  stats: LiftStats | undefined;
}) {
  const [open, setOpen] = useState(false);
  const done = sets.filter((set) => set.done);
  const totalReps = done.reduce((sum, set) => sum + (set.reps ?? 0), 0);
  // Volume = kg × reps opgeteld: een gangbare maat voor hoeveel werk je verzette.
  const volume = done.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0);
  const heaviest = Math.max(0, ...done.map((set) => set.weight ?? 0));
  const bestToday = Math.max(0, ...done.map((set) => set.e1rm ?? 0));
  const reference = stats?.reference;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={`Stats van ${name}`} />}>
        <ChartColumnIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-lg gap-0 overflow-y-auto rounded-t-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <SheetHeader className="p-0 pr-12">
          <SheetTitle className="text-lg font-bold">{name}</SheetTitle>
          <SheetDescription>Vandaag</SheetDescription>
        </SheetHeader>
        <dl className="mt-4 grid grid-cols-2 gap-2">
          <Stat label="Sets gedaan" value={`${done.length} / ${sets.length}`} />
          <Stat label="Reps" value={formatNumber(totalReps, 0)} />
          <Stat label="Volume" value={`${formatNumber(volume, 0)} kg`} />
          <Stat label="Zwaarste set" value={heaviest ? `${formatNumber(heaviest, 2)} kg` : "–"} />
          <Stat label="Geschat 1RM vandaag" value={bestToday ? formatLoad(bestToday) : "–"} />
          <Stat label="Beste geschat 1RM" value={formatLoad(stats?.best)} />
        </dl>
        <div className="mt-4 flex flex-col gap-1 text-sm tabular-nums">
          {done.length > 0 && (
            <p>
              <span className="text-chalk/60">Je sets: </span>
              {done.map((set) => `${set.weight !== null ? formatNumber(set.weight, 2) : "BW"}×${set.reps ?? "?"}`).join(", ")}
            </p>
          )}
          {previous && (
            <p>
              <span className="text-chalk/60">Vorige keer ({formatDate(previous.date)}): </span>
              {describePrevious(previous)}
            </p>
          )}
          {reference && (
            <p>
              <span className="text-chalk/60">Het voorstel rekent met je geschat 1RM: </span>
              {formatLoad(reference.e1rm)}, het gemiddelde van je laatste trainingen (tot {formatDate(reference.date)}). Vul je bij een set je RPE in, dan stuurt
              het voorstel mee bij.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** "100×5 @8, 100×5 @8,5": alle sets van de vorige keer. */
export function describePrevious(previous: PreviousPerformance) {
  return previous.sets
    .map((set) => `${set.weight !== null ? formatNumber(set.weight, 2) : "BW"}×${set.reps ?? "?"}${set.rpe !== null ? ` @${formatNumber(set.rpe)}` : ""}`)
    .join(", ");
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-tint/5 p-3">
      <dt className="text-xs text-chalk/60">{label}</dt>
      <dd className="mt-1 text-lg font-bold tabular-nums">{value}</dd>
    </div>
  );
}
