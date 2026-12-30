import { describe, expect, it } from "vitest";
import { suggestionFor } from "@/app/app/log/calculations";
import type { DraftExercise, DraftSet } from "@/app/app/log/types";
import { pickReferenceE1rm } from "@/lib/stats";

const today = "2026-12-30";
const days = (...values: [string, number][]) => values.map(([date, e1rm]) => ({ date, e1rm }));

describe("pickReferenceE1rm", () => {
  it("geeft niets zonder recente training", () => {
    expect(pickReferenceE1rm([], today)).toBeNull();
    expect(pickReferenceE1rm(days(["2026-06-01", 150]), today)).toBeNull();
  });
  it("negeert één lichte dag en één typfout", () => {
    const usual = days(["2026-12-07", 120], ["2026-12-14", 121], ["2026-12-21", 122]);
    expect(pickReferenceE1rm([...usual, { date: "2026-12-28", e1rm: 80 }], today)!.e1rm).toBeCloseTo(121.4, 1);
    expect(pickReferenceE1rm([...usual, { date: "2026-12-28", e1rm: 1200 }], today)!.e1rm).toBeCloseTo(121.4, 1);
  });
  it("volgt als je kracht echt gezakt is", () => {
    const result = pickReferenceE1rm(days(["2026-12-07", 120], ["2026-12-14", 120], ["2026-12-17", 95], ["2026-12-21", 95], ["2026-12-28", 95]), today)!;
    expect(result.e1rm).toBe(95);
  });
  it("weegt recente trainingen zwaarder", () => {
    // Een week verschil = half gewicht: (124 + 118 / 2) / 1,5 = 122
    expect(pickReferenceE1rm(days(["2026-12-21", 118], ["2026-12-28", 124]), today)).toEqual({ e1rm: 122, date: "2026-12-28" });
  });
  it("valt terug op alles als twee trainingen ver uit elkaar liggen", () => {
    expect(pickReferenceE1rm(days(["2026-12-21", 60], ["2026-12-28", 120]), today)!.e1rm).toBe(100);
  });
});

describe("suggestionFor", () => {
  const set = (change: Partial<DraftSet> = {}): DraftSet => ({ key: "s", reps: "", weight: "", rpe: "", done: false, ...change });
  const exercise = (...sets: DraftSet[]): DraftExercise => ({
    key: "k", exerciseId: "e", name: "Squat", targetSets: 3, targetReps: "5", targetIntensity: "RPE 8", optional: false, barbell: true, notes: "", sets,
  });
  const stats = { e: { reference: { e1rm: 123.5, date: "2026-12-28" }, best: 130 } };
  const weight = (e: DraftExercise, s: Parameters<typeof suggestionFor>[1] = stats) => suggestionFor(e, s, {})?.weight;

  it("start vanaf je geschiedenis", () => {
    expect(suggestionFor(exercise(set()), stats, {})).toMatchObject({ weight: 100, adjusted: false }); // 123,5 × 81%
  });
  it("stuurt bij met de RPE die je invult", () => {
    expect(weight(exercise(set({ done: true, reps: "5", weight: "100", rpe: "9,5" }), set()))).toBe(97.5);
    expect(weight(exercise(set({ done: true, reps: "5", weight: "100", rpe: "6" }), set()))).toBe(102.5);
  });
  it("verandert niet zonder RPE of zolang de set niet af is", () => {
    expect(weight(exercise(set({ done: true, reps: "5", weight: "100" }), set()))).toBe(100);
    expect(weight(exercise(set({ reps: "5", weight: "100", rpe: "10" }), set()))).toBe(100);
  });
  it("stuurt nooit meer dan 10% bij", () => {
    expect(weight(exercise(set({ done: true, reps: "5", weight: "1000", rpe: "8" }), set()))).toBe(110);
  });
  it("stelt ook iets voor bij een nieuwe oefening, na je eerste set met RPE", () => {
    expect(weight(exercise(set()), {})).toBeUndefined();
    expect(weight(exercise(set({ done: true, reps: "5", weight: "60", rpe: "7" }), set()), {})).toBe(62.5);
  });
  it("laat het gewicht van je coach altijd voorgaan", () => {
    expect(suggestionFor(exercise(set({ done: true, reps: "5", weight: "100", rpe: "10" })), stats, { e: 90 })).toEqual({ source: "coach", weight: 90 });
  });
});
