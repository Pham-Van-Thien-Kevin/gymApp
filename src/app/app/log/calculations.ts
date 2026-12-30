// Pure berekeningen van de logger: geen React, geen state. Ze staan apart zodat de
// logger (state en opslaan) en de oefeningkaart (tonen) dezelfde regels gebruiken.
import { parseDecimal, parseInteger } from "@/lib/parse";
import { nextWeight, type DoneSet } from "@/lib/next-weight";
import { estimateOneRepMax, targetRpeFrom } from "@/lib/rpe";
import type { PreviousPerformance } from "@/lib/types";
import type { Suggestion } from "./lift-insights";
import type { DraftExercise, DraftSet } from "./types";

/** Ondergrens van een rep-doel: "8-10" → "8". */
export function lowerBound(reps: string | null) {
  return reps?.match(/\d+/)?.[0] ?? "";
}

/** De set van vorige keer op dezelfde plaats; deed je er toen minder, dan de laatste. */
export function previousSet(previous: PreviousPerformance | undefined, index: number): DoneSet | undefined {
  return previous?.sets[index] ?? previous?.sets.at(-1);
}

/** De reps van een set: wat er al stond (bv. uit je sheet), anders je doel. */
export function repsFor(exercise: DraftExercise, set: DraftSet, previous: PreviousPerformance | undefined) {
  return set.reps || lowerBound(targetFor(exercise, previousSet(previous, exercise.sets.indexOf(set))).reps);
}

/** 102.5 → "102,5", zoals je het zelf zou typen. */
export const toInput = (value: number) => String(value).replace(".", ",");

/**
 * Het doel van een oefening: dat uit het schema, of, bij een vrije oefening zonder
 * doel, wat je vorige keer deed (en de allereerste keer 5 reps @ RPE 8).
 */
export function targetFor(exercise: DraftExercise, last: DoneSet | undefined) {
  return {
    reps: exercise.targetReps ?? String(last?.reps ?? 5),
    rpe: exercise.targetIntensity ?? `RPE ${toInput(last?.rpe ?? 8)}`,
  };
}

/** Het gewicht voor set `index`: van je coach, of anders volgens de regel in lib/next-weight. */
export function suggestionFor(
  exercise: DraftExercise,
  index: number,
  previous: PreviousPerformance | undefined,
  coachWeights: Record<string, number>,
): Suggestion | null {
  const coachWeight = coachWeights[exercise.exerciseId];
  if (coachWeight !== undefined) return { source: "coach", weight: coachWeight };
  const today = exercise.sets.map((set) =>
    set.done ? { reps: parseInteger(set.reps), weight: parseDecimal(set.weight), rpe: parseDecimal(set.rpe) } : null,
  );
  const next = nextWeight(previous, { reps: exercise.targetReps, rpe: exercise.targetIntensity }, index, today);
  return next && { source: "history", ...next };
}

// --- Notities ---------------------------------------------------------------
// Er is één notitieveld per oefening in de database. Schrijf jij iets bij, dan komt
// dat onder de tekst van je coach, zodat die uitleg nooit overschreven wordt.

/** Wat jij zelf bij de oefening schreef, zonder de tekst van je coach. */
export function ownNote(notes: string, coachNote: string): string {
  if (!coachNote) return notes;
  if (notes === coachNote) return "";
  return notes.startsWith(`${coachNote}\n`) ? notes.slice(coachNote.length + 1) : notes;
}

/** Omgekeerd: de tekst van je coach met jouw notitie eronder, zoals we ze bewaren. */
export function withCoachNote(own: string, coachNote: string): string {
  if (!coachNote) return own;
  return own ? `${coachNote}\n${own}` : coachNote;
}

/** Is deze afgevinkte set een record? Pas als er al een vorig record was (je eerste keer is altijd "beste"). */
export function isPrSet(set: DraftSet, exercise: DraftExercise, best: number | null): boolean {
  const e1rm = set.done ? setE1rm(set, exercise) : null;
  return best !== null && e1rm !== null && e1rm > best + 0.05;
}

/** Geschat 1RM van een ingevulde set. Zonder ingevulde RPE nemen we de doel-RPE. */
export function setE1rm(set: DraftSet, exercise: DraftExercise): number | null {
  const weight = parseDecimal(set.weight);
  const reps = parseInteger(set.reps);
  if (!weight || !reps) return null;
  const rpe = set.rpe.trim() ? parseDecimal(set.rpe) : targetRpeFrom(exercise.targetIntensity);
  return estimateOneRepMax(weight, reps, rpe);
}
