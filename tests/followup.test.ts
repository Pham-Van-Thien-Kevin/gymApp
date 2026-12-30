import { describe, expect, it } from "vitest";
import { clientPeriods, followupHref, isSchemaDay, parseFollowup, weekPhase, weekScore } from "@/lib/followup";

const today = "2026-12-30"; // een woensdag
const schema = { start: "2026-12-09", weekdays: [0, 2, 4] };

describe("opvolging: URL", () => {
  it("valt terug op vandaag bij onbekende of foute waarden", () => {
    expect(parseFollowup({ weergave: "jaar", datum: "2026-13-40" }, today)).toEqual({ view: "week", date: today, client: null });
  });
  it("leest zijn eigen links terug", () => {
    const query = { view: "week", date: "2026-12-21", client: "abc" } as const;
    const params = Object.fromEntries(new URL(followupHref(query), "http://x").searchParams);
    expect(parseFollowup(params, today)).toEqual(query);
  });
});

describe("opvolging: blokken en maanden", () => {
  const blocks = [
    { number: 1, start_date: "2026-11-02", weeks: 4 },
    { number: 2, start_date: "2026-11-30", weeks: 5 },
    { number: 3, start_date: "2027-01-04", weeks: 4 },
  ];
  it("toont begonnen blokken, nieuwste eerst, met al hun weken", () => {
    const periods = clientPeriods(blocks, today);
    expect(periods.map((p) => p.label)).toEqual(["Blok 2", "Blok 1"]);
    expect(periods[0].mondays).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
  });
  it("valt zonder blokken terug op maanden, ook over de jaargrens", () => {
    const periods = clientPeriods([], "2027-01-02", 2); // zaterdag; de maandag is nog 28 december
    expect(periods.map((p) => p.mondays[0])).toEqual(["2026-12-07", "2026-11-02"]);
    expect(periods[0].mondays).toHaveLength(4);
  });
});

describe("opvolging: weken", () => {
  it("telt een gemiste sessie mee in het totaal", () => {
    const sessions = [
      { date: "2026-12-01", status: "completed" as const },
      { date: "2026-12-03", status: "planned" as const },
    ];
    expect(weekScore(sessions, "2026-11-30", schema)).toEqual({ done: 1, total: 2 });
  });
  it("gebruikt het schema pas vanaf de week waarin het startte", () => {
    expect(weekScore([], "2026-11-30", schema)).toEqual({ done: 0, total: 0 });
    expect(weekScore([], "2026-12-07", schema)).toEqual({ done: 0, total: 3 });
  });
  it("kent schemadagen en de fase van een week", () => {
    expect(isSchemaDay("2026-12-30", schema)).toBe(true);
    expect(isSchemaDay("2026-12-31", schema)).toBe(false);
    expect(isSchemaDay("2026-12-07", schema)).toBe(false);
    expect(["2026-12-21", "2026-12-28", "2027-01-04"].map((m) => weekPhase(m, today))).toEqual(["voorbij", "bezig", "later"]);
  });
});
