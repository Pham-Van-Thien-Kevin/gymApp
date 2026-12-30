// Kleine presentatie-onderdelen van de logger (geen eigen state, geen hooks).
// Ze worden gebruikt binnen de Client Component WorkoutLogger, maar hebben zelf
// geen "use client" nodig: wat een Client Component importeert, draait mee in de browser.
import { Button } from "@/components/ui/button";
import { BAR_WEIGHT, MAX_TABLE_REPS, RPE_TABLE, platesPerSide } from "@/lib/rpe";
import { formatLoad, formatNumber } from "@/lib/stats";

/** Een voorgesteld gewicht: van je coach, of berekend door de app uit je geschat 1RM. */
export type Suggestion =
  | { source: "coach"; weight: number }
  | { source: "app"; weight: number; reps: number; rpe: number; /** Bijgestuurd met je sets van vandaag? */ adjusted: boolean };

/**
 * Eén korte regel: "Voorstel 85 kg voor 5 @ RPE 7" of "Je coach stelt 85 kg voor",
 * met een knop om in te vullen. Waar het voorstel vandaan komt, staat bij de stats.
 */
export function SuggestionLine({ suggestion, exerciseName, onFill }: { suggestion: Suggestion; exerciseName: string; onFill: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 truncate text-sm">
        <span className="text-chalk/60">{suggestion.source === "coach" ? "Je coach stelt " : suggestion.adjusted ? "Bijgesteld " : "Voorstel "}</span>
        <span className="font-bold tabular-nums">{formatNumber(suggestion.weight, 2)} kg</span>
        <span className="text-chalk/60">
          {suggestion.source === "coach" ? " voor" : ` voor ${suggestion.reps} @ RPE ${formatNumber(suggestion.rpe)}`}
        </span>
      </p>
      <Button
        variant="secondary"
        size="sm"
        onClick={onFill}
        aria-label={`Invullen: voorstel van ${formatNumber(suggestion.weight, 2)} kg bij ${exerciseName}`}
      >
        Invullen
      </Button>
    </div>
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
        aria-label={`Aantal reps voor het voorstel bij ${exerciseName}`}
        className="min-h-11 min-w-14 rounded-lg border border-input bg-ink px-2 tabular-nums"
        value={reps}
        onChange={(event) => onChange(Number(event.target.value), rpe)}
      >
        {REP_OPTIONS.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <span className="text-chalk/60">reps @ RPE</span>
      <select
        aria-label={`RPE voor het voorstel bij ${exerciseName}`}
        className="min-h-11 min-w-14 rounded-lg border border-input bg-ink px-2 tabular-nums"
        value={rpe}
        onChange={(event) => onChange(reps, Number(event.target.value))}
      >
        {RPE_OPTIONS.map((value) => (
          <option key={value} value={value}>
            {formatNumber(value)}
          </option>
        ))}
      </select>
    </div>
  );
}
