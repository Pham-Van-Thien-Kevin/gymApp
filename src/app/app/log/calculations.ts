// Pure berekeningen van de logger: geen React, geen state. Ze staan apart zodat de
// logger (state en opslaan) en de oefeningkaart (tonen) dezelfde regels gebruiken.
import { parseDecimal, parseInteger } from "@/lib/parse";
import { estimateOneRepMax, suggestFromTarget, targetRpeFrom } from "@/lib/rpe";
import type { LiftStats } from "@/lib/types";
import type { Suggestion } from "./lift-insights";
import type { DraftExercise, DraftSet } from "./types";

/** Ondergrens van een rep-doel: "8-10" → "8". */
export function lowerBound(reps: string | null) {
  return reps?.match(/\d+/)?.[0] ?? "";
}

/** De reps van een set: wat er al stond (bv. uit je sheet), anders je doel. */
export function repsFor(exercise: DraftExercise, set: DraftSet) {
  return set.reps || lowerBound(targetFor(exercise).reps);
}

/** 102.5 → "102,5", zoals je het zelf zou typen. */
export const toInput = (value: number) => String(value).replace(".", ",");

/**
 * Het doel waarvoor we een gewicht voorstellen: dat uit het schema, of, bij een
 * vrije oefening zonder doel, standaard 5 reps @ RPE 8 (aan te passen in de logger).
 */
export function targetFor(exercise: DraftExercise) {
  return exercise.targetIntensity
    ? { reps: exercise.targetReps, rpe: exercise.targetIntensity }
    : { reps: "5", rpe: "RPE 8" };
}

/**
 * Je geschat 1RM van vandaag, uit de afgevinkte sets waar je zelf een RPE bij zette.
 * Zonder ingevulde RPE weten we niet hoe zwaar het was, dus die sets tellen niet mee.
 */
function todaysE1rm(exercise: DraftExercise): number | null {
  const rated = exercise.sets.filter((set) => set.done && set.rpe.trim()).flatMap((set) => setE1rm(set, exercise) ?? []);
  return rated.length > 0 ? rated.reduce((sum, e1rm) => sum + e1rm, 0) / rated.length : null;
}

/** Zoveel mag één training het 1RM uit je geschiedenis hoogstens bijsturen (10%), ook bij een typfout. */
const MAX_ADJUSTMENT = 0.1;

/**
 * Voorgesteld gewicht: geschat 1RM × percentage uit de RPE-tabel voor het doel
 * (ondergrens van reps en RPE). Het 1RM komt uit je laatste trainingen, en schuift
 * tijdens de training half mee met wat je sets vandaag aangeven: voelde set 1 zwaarder
 * dan gepland, dan is het voorstel voor set 2 lichter. Geen doel-RPE, of geen
 * geschiedenis én geen set met RPE → geen voorstel.
 */
export function suggestionFor(exercise: DraftExercise, stats: Record<string, LiftStats>, coachWeights: Record<string, number>): Suggestion | null {
  // Zette je coach een gewicht voor deze oefening? Dan gaat dat voor op de berekening.
  const coachWeight = coachWeights[exercise.exerciseId];
  if (coachWeight !== undefined) return { source: "coach", weight: coachWeight };
  const history = stats[exercise.exerciseId]?.reference?.e1rm ?? null;
  const today = todaysE1rm(exercise);
  let e1rm = history ?? today;
  if (history !== null && today !== null) {
    const limit = history * MAX_ADJUSTMENT;
    e1rm = history + Math.min(limit, Math.max(-limit, (today - history) / 2));
  }
  const target = targetFor(exercise);
  const suggestion = suggestFromTarget(e1rm, target.reps, target.rpe);
  return suggestion ? { source: "app", ...suggestion, adjusted: today !== null } : null;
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
