import { describe, expect, it } from "vitest";
import { ownNote, repsFor, suggestionFor, withCoachNote } from "@/app/app/log/calculations";
import type { DraftExercise, DraftSet } from "@/app/app/log/types";
import { pickReferenceE1rm } from "@/lib/stats";
import type { PreviousPerformance } from "@/lib/types";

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
  const done = (weight: string, rpe = "", reps = "5") => set({ done: true, reps, weight, rpe });
  const exercise = (sets: DraftSet[], change: Partial<DraftExercise> = {}): DraftExercise => ({
    key: "k", exerciseId: "e", name: "Squat", targetSets: 3, targetReps: "5", targetIntensity: "RPE 8", optional: false, barbell: true, notes: "", sets, ...change,
  });
  const last = (...sets: [number, number, number | null][]): PreviousPerformance => ({ date: "2026-12-28", sets: sets.map(([weight, reps, rpe]) => ({ weight, reps, rpe })) });
  const weight = (previous: PreviousPerformance | undefined, sets = [set()], index = 0, change: Partial<DraftExercise> = {}) =>
    suggestionFor(exercise(sets, change), index, previous, {})?.weight;

  it("neemt hetzelfde gewicht als de RPE klopte of niet genoteerd is", () => {
    expect(suggestionFor(exercise([set()]), 0, last([100, 5, 8]), {})).toMatchObject({ weight: 100, same: true });
    expect(weight(last([100, 5, null]))).toBe(100);
    expect(weight(last([101.25, 5, 8]))).toBe(101.25); // niet afgerond
    expect(weight(last([100, 5, 8.5]), [set()], 0, { targetIntensity: "RPE 8-8,5" })).toBe(100);
  });
  it("past aan als de RPE anders was", () => {
    expect(weight(last([100, 5, 9]))).toBe(97.5);
    expect(weight(last([100, 5, 7]))).toBe(102.5);
    expect(weight(last([22, 5, 8.5]))).toBe(22); // afronden maakt een te zware set nooit zwaarder
  });
  it("rekent om als je schema andere reps vraagt", () => {
    expect(weight(last([100, 5, 8]), [set()], 0, { targetReps: "3" })).toBe(105);
    expect(weight(last([100, 9, 8]), [set()], 0, { targetReps: "8-10" })).toBe(100);
  });
  it("volgt per set wat je vorige keer deed", () => {
    const previous = last([100, 5, 8], [90, 5, 8]);
    expect([0, 1, 2].map((i) => weight(previous, [set(), set(), set()], i))).toEqual([100, 90, 90]);
  });
  it("schuift mee met de RPE die je vandaag schrijft", () => {
    const previous = last([100, 5, 8], [100, 5, 8]);
    expect(weight(previous, [done("100", "8"), set()], 1)).toBe(100);
    expect(weight(previous, [done("100"), set()], 1)).toBe(100);
    expect(weight(previous, [done("100", "9"), set()], 1)).toBe(97.5);
    expect(weight(previous, [done("105", "8"), set()], 1)).toBe(105);
    expect(weight(previous, [set({ weight: "100", rpe: "10" }), set()], 1)).toBe(100); // nog niet af
  });
  it("houdt bij een vrije oefening je vorige keer aan", () => {
    const free = { targetSets: null, targetReps: null, targetIntensity: null };
    expect(weight(last([40, 12, 7]), [set()], 0, free)).toBe(40);
    expect(repsFor(exercise([set()], free), set(), last([40, 12, 7]))).toBe("12");
  });
  it("werkt ook bij een nieuwe oefening, na je eerste set", () => {
    expect(weight(undefined)).toBeUndefined();
    expect(weight(undefined, [done("60", "7"), set()], 1)).toBe(62.5);
  });
  it("laat het gewicht van je coach altijd voorgaan", () => {
    expect(suggestionFor(exercise([done("100", "10")]), 0, last([100, 5, 8]), { e: 90 })).toEqual({ source: "coach", weight: 90 });
  });
});

describe("notities van de coach", () => {
  const coach = "Knieën naar buiten.\nBuik aanspannen.";
  it("bewaart de tekst van de coach als je zelf iets bijschrijft", () => {
    const saved = withCoachNote("Ging vlot", coach);
    expect(saved).toBe(`${coach}\nGing vlot`);
    expect(ownNote(saved, coach)).toBe("Ging vlot");
  });
  it("toont een lege eigen notitie zolang je niets schreef", () => {
    expect(ownNote(coach, coach)).toBe("");
    expect(withCoachNote("", coach)).toBe(coach);
    expect(ownNote("Van mij", "")).toBe("Van mij");
  });
});
