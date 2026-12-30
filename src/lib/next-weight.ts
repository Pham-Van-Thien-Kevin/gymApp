// Welk gewicht neem je vandaag? De regel: hetzelfde als vorige keer, tenzij de RPE
// (of het aantal reps) niet klopte met je doel. Pure functies: geen database, geen React.
import { percentageOf1RM, roundToIncrement, targetRpeFrom, MIN_TABLE_RPE } from "@/lib/rpe";
import type { PreviousPerformance, ProgramExercise } from "@/lib/types";

export type DoneSet = PreviousPerformance["sets"][number];
/** Een doel als bereik: "8-10" → [8, 10] en "5" → [5, 5]. null = geen doel. */
type Range = [low: number, high: number] | null;

export type NextWeight = {
  weight: number;
  /** Exact het gewicht van dezelfde set vorige keer? */
  same: boolean;
  /** De set waarop we ons baseren, en of je die vandaag deed. */
  basis: DoneSet & { today: boolean };
};

function rangeOf(text: string | null): Range {
  const numbers = text?.match(/(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?/);
  if (!numbers) return null;
  const low = Number(numbers[1].replace(",", "."));
  return [low, numbers[2] ? Number(numbers[2].replace(",", ".")) : low];
}

/** Het dichtste getal binnen het bereik. Lag het er al in, dan verandert er niets. */
const clamp = (value: number, [low, high]: [number, number]) => Math.min(high, Math.max(low, value));

/**
 * Het gewicht waarmee deze set wél op het doel had gezeten (nog niet afgerond).
 * Klopte de set, dan is dat gewoon hetzelfde gewicht. Anders schalen we met de
 * RPE-tabel: 100 kg × 5 @ RPE 9 (84%) met doel RPE 8 (81%) → 100 × 81 / 84 = 96,4 kg.
 */
function onTarget(set: DoneSet, reps: Range, rpe: Range): number | null {
  if (!set.weight) return null;
  const doneReps = set.reps ?? reps?.[0] ?? 5;
  // Geen RPE genoteerd: dan nemen we aan dat het gewicht goed zat.
  const doneRpe = Math.max(MIN_TABLE_RPE, set.rpe ?? rpe?.[0] ?? 8);
  const wantedReps = reps ? clamp(doneReps, reps) : doneReps;
  const wantedRpe = rpe ? clamp(doneRpe, rpe) : doneRpe;
  if (wantedReps === doneReps && wantedRpe === doneRpe) return set.weight;
  const done = percentageOf1RM(doneReps, doneRpe);
  const wanted = percentageOf1RM(wantedReps, wantedRpe);
  return done && wanted ? (set.weight * wanted) / done : set.weight; // buiten de tabel: niets wijzigen
}

/** Op 2,5 kg afronden, maar nooit de verkeerde kant op: te zwaar wordt niet nóg zwaarder. */
function round(weight: number, from: number) {
  const rounded = roundToIncrement(weight);
  return weight < from ? Math.min(rounded, from) : Math.max(rounded, from);
}

/**
 * Gewicht voor set nummer `index` (vanaf 0). `today` zijn de sets van vandaag, met null
 * voor een set die nog niet af is. Deed je er al een, dan schuift de rest evenveel mee:
 * was set 1 vandaag te zwaar, dan worden set 2 en 3 ook lichter.
 */
export function nextWeight(
  previous: PreviousPerformance | undefined,
  target: { reps: string | null; rpe: string | null },
  index = 0,
  today: (DoneSet | null)[] = [],
): NextWeight | null {
  const reps = rangeOf(target.reps);
  // targetRpeFrom herkent of er echt een RPE staat (en niet bv. "75%" of een zin).
  const rpeLow = targetRpeFrom(target.rpe);
  const rpe = rpeLow !== null && rpeLow <= 10 ? rangeOf(target.rpe) : null;

  // Meer sets dan vorige keer? Dan telt de laatste set van toen.
  const lastTime = (i: number) => previous?.sets[i] ?? previous?.sets.at(-1);
  // Zonder doel (vrije oefening) is je set van vorige keer het doel.
  const needed = (set: DoneSet, i: number) =>
    onTarget(set, reps ?? rangeOf(lastTime(i)?.reps?.toString() ?? null), rpe ?? rangeOf(lastTime(i)?.rpe?.toString() ?? null));

  const last = lastTime(index);
  const fromHistory = last ? needed(last, index) : null;
  const doneIndex = today.findLastIndex((set, i) => i !== index && Boolean(set?.weight));
  const done = today[doneIndex];

  let exact = fromHistory;
  if (done) {
    const doneNeeded = needed(done, doneIndex)!;
    const sameSetLastTime = lastTime(doneIndex);
    const expected = sameSetLastTime ? needed(sameSetLastTime, doneIndex) : null;
    exact = fromHistory && expected ? (fromHistory * doneNeeded) / expected : doneNeeded;
  }
  const basis = done ?? last;
  if (!exact || !basis?.weight) return null;

  // Hetzelfde gewicht als toen of als daarnet nemen we letterlijk over, zonder afronden.
  const literal = [last?.weight, basis.weight].find((weight) => weight && Math.abs(weight - exact) < 0.01);
  const weight = literal ?? round(exact, basis.weight);
  return { weight, same: weight === last?.weight, basis: { ...basis, today: Boolean(done) } };
}

/** Hetzelfde gewicht, maar dan per schema-oefening (sleutel = program_exercise.id), voor Home en Schema. */
export function programWeights(exercises: ProgramExercise[], previous: Record<string, PreviousPerformance>): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const pe of exercises) {
    const next = pe.exercise && nextWeight(previous[pe.exercise.id], { reps: pe.target_reps, rpe: pe.target_rpe });
    if (next) weights[pe.id] = next.weight;
  }
  return weights;
}
