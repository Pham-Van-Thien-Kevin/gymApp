// Kleine presentatie-onderdelen van de logger (geen eigen state, geen hooks).
// Ze worden gebruikt binnen de Client Component WorkoutLogger, maar hebben zelf
// geen "use client" nodig: wat een Client Component importeert, draait mee in de browser.
import type { DoneSet, NextWeight } from "@/lib/next-weight";
import { BAR_WEIGHT, MAX_TABLE_REPS, RPE_TABLE, platesPerSide } from "@/lib/rpe";
import { formatLoad, formatNumber } from "@/lib/stats";

/** Het gewicht voor je volgende set: van je coach, of op basis van wat je vorige keer deed. */
export type Suggestion = { source: "coach"; weight: number } | ({ source: "history" } & NextWeight);

/** "100×5 @8": één set in het kort. */
export function describeSet(set: DoneSet) {
  return `${set.weight !== null ? formatNumber(set.weight, 2) : "BW"}×${set.reps ?? "?"}${set.rpe !== null ? ` @${formatNumber(set.rpe)}` : ""}`;
}

/** Eén korte regel met het gewicht voor je volgende set en waarom. Er wordt niets ingevuld. */
export function SuggestionLine({ suggestion }: { suggestion: Suggestion }) {
  let reason = "van je coach";
  if (suggestion.source === "history") {
    const { same, basis } = suggestion;
    reason = same ? "zelfde als vorige keer" : `${basis.today ? "na je set" : "vorige keer"} ${describeSet(basis)}`;
  }
  return (
    <p className="text-sm">
      <span className="text-chalk/60">Neem </span>
      <span className="font-bold tabular-nums">{formatNumber(suggestion.weight, 2)} kg</span>
      <span className="text-chalk/60 tabular-nums"> · {reason}</span>
    </p>
  );
}

/** Schijven per kant van de stang voor het gewicht dat je nu gaat laden. */
export function PlatesLine({ weight }: { weight: number }) {
  const result = platesPerSide(weight);
  return (
    <p className="text-sm text-chalk/70">
      {formatNumber(weight, 2)} kg:{" "}
      {!result ? (
        <span>lichter dan de stang ({BAR_WEIGHT} kg)</span>
      ) : result.plates.length === 0 ? (
        <span className="font-semibold text-chalk">enkel de stang</span>
      ) : (
        <>
          stang ({BAR_WEIGHT}) + per kant{" "}
          <span className="font-semibold tabular-nums text-chalk">{result.plates.map((plate) => formatNumber(plate, 2)).join(" · ")}</span>
        </>
      )}
      {result && result.rest > 0 && <span> (+ {formatNumber(result.rest, 2)} kg past niet met schijven)</span>}
    </p>
  );
}

/** Meldt een persoonlijk record: in kleur, want dit is een moment om te vieren. */
export function PrLine({ e1rm, previousBest }: { e1rm: number; previousBest: number }) {
  return (
    <p role="status" className="text-sm font-semibold text-primary">
      <span aria-hidden="true">▲ </span>
      Nieuw record! Geschat 1RM {formatLoad(e1rm)}
      <span className="font-normal text-chalk/70"> (vorige beste {formatNumber(previousBest, 1)} kg)</span>
    </p>
  );
}

/** De keuzes, plus je huidige waarde als die er niet bij zit (bv. 15 reps). */
const withCurrent = (options: number[], value: number) => (options.includes(value) ? options : [...options, value]);

const REP_OPTIONS = Array.from({ length: MAX_TABLE_REPS }, (_, i) => i + 1);
const RPE_OPTIONS = Object.keys(RPE_TABLE)
  .map(Number)
  .sort((a, b) => b - a);

/** "Doel [5] reps @ RPE [8]": voor oefeningen zonder doel uit het schema. */
export function TargetPicker({
  exerciseName,
  reps,
  rpe,
  onChange,
}: {
  exerciseName: string;
  reps: number;
  rpe: number;
  onChange: (reps: number, rpe: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-chalk/60">Doel</span>
      <select
        aria-label={`Doel: aantal reps bij ${exerciseName}`}
        className="min-h-11 min-w-14 rounded-lg border border-input bg-ink px-2 tabular-nums"
        value={reps}
        onChange={(event) => onChange(Number(event.target.value), rpe)}
      >
        {withCurrent(REP_OPTIONS, reps).map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <span className="text-chalk/60">reps @ RPE</span>
      <select
        aria-label={`Doel: RPE bij ${exerciseName}`}
        className="min-h-11 min-w-14 rounded-lg border border-input bg-ink px-2 tabular-nums"
        value={rpe}
        onChange={(event) => onChange(reps, Number(event.target.value))}
      >
        {withCurrent(RPE_OPTIONS, rpe).map((value) => (
          <option key={value} value={value}>
            {formatNumber(value)}
          </option>
        ))}
      </select>
    </div>
  );
}
