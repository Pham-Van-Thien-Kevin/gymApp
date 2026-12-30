import { describe, expect, it } from "vitest";
import { compareTopSets, historyHref, parseHistoryQuery, summarizeSets, topSet } from "@/lib/history";

const id = "0b7c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d";

describe("parseHistoryQuery", () => {
  it("geeft standaardwaarden zonder parameters", () => {
    expect(parseHistoryQuery({})).toEqual({ filter: "alles", exercise: null, page: 1 });
  });

  it("leest geldige filters, oefening en pagina", () => {
    expect(parseHistoryQuery({ filter: "feedback", oefening: id, pagina: "3" })).toEqual({ filter: "feedback", exercise: id, page: 3 });
  });

  it("negeert onzin", () => {
    expect(parseHistoryQuery({ filter: "drop table", oefening: "abc", pagina: "-2" })).toEqual({ filter: "alles", exercise: null, page: 1 });
    expect(parseHistoryQuery({ pagina: "x" }).page).toBe(1);
  });

  it("neemt de eerste waarde bij herhaalde parameters", () => {
    expect(parseHistoryQuery({ filter: ["gedaan", "gepland"] }).filter).toBe("gedaan");
  });
});

describe("historyHref", () => {
  it("laat standaardwaarden weg", () => {
    expect(historyHref("/app/history", { filter: "alles", page: 1 })).toBe("/app/history");
  });

  it("bewaart filters en extra parameters", () => {
    expect(historyHref("/trainer/clients/x", { filter: "gedaan", exercise: id, page: 2 }, { tab: "historiek" })).toBe(
      `/trainer/clients/x?tab=historiek&filter=gedaan&oefening=${id}&pagina=2`,
    );
  });
});

describe("topSet", () => {
  it("kiest het zwaarste gewicht, bij gelijk gewicht de meeste reps", () => {
    expect(topSet([{ weight: 100, reps: 5 }, { weight: 110, reps: 3 }, { weight: 110, reps: 4 }])).toEqual({ weight: 110, reps: 4 });
  });

  it("negeert sets zonder gewicht", () => {
    expect(topSet([{ weight: null, reps: 10 }])).toBeNull();
  });
});

describe("compareTopSets", () => {
  it("toont meer gewicht", () => {
    expect(compareTopSets([{ weight: 142.5, reps: 5 }], [{ weight: 140, reps: 5 }])).toEqual({ trend: "up", text: "+2,5 kg" });
  });

  it("toont minder gewicht", () => {
    expect(compareTopSets([{ weight: 135, reps: 5 }], [{ weight: 140, reps: 5 }])?.trend).toBe("down");
  });

  it("vergelijkt reps bij hetzelfde gewicht", () => {
    expect(compareTopSets([{ weight: 140, reps: 6 }], [{ weight: 140, reps: 5 }])).toEqual({ trend: "up", text: "+1 rep" });
    expect(compareTopSets([{ weight: 140, reps: 3 }], [{ weight: 140, reps: 5 }])).toEqual({ trend: "down", text: "−2 reps" });
  });

  it("zegt gelijk bij dezelfde set", () => {
    expect(compareTopSets([{ weight: 140, reps: 5 }], [{ weight: 140, reps: 5 }])?.trend).toBe("same");
  });

  it("geeft null zonder vergelijkbare sets", () => {
    expect(compareTopSets([], [{ weight: 140, reps: 5 }])).toBeNull();
  });
});

describe("summarizeSets", () => {
  it("vat gelijke sets samen", () => {
    expect(summarizeSets([{ weight: 140, reps: 5 }, { weight: 140, reps: 5 }, { weight: 140, reps: 5 }])).toBe("3 × 5 @ 140 kg");
  });

  it("somt verschillende sets op", () => {
    expect(summarizeSets([{ weight: 140, reps: 5 }, { weight: 142.5, reps: 3 }])).toBe("140×5 · 142,5×3");
  });

  it("werkt zonder gewicht", () => {
    expect(summarizeSets([{ weight: null, reps: 10 }, { weight: null, reps: 10 }])).toBe("2 × 10");
    expect(summarizeSets([])).toBe("–");
  });
});

describe("kalender in de historiek", () => {
  it("opent op de maand van je laatste training, tenzij je zelf een maand kiest", async () => {
    const { calendarMonth } = await import("@/lib/history");
    const today = "2026-12-30";
    expect(calendarMonth(undefined, "2026-10-15", today)).toBe("2026-10-01");
    expect(calendarMonth("2026-08", "2026-10-15", today)).toBe("2026-08-01");
    expect(calendarMonth(undefined, undefined, today)).toBe("2026-12-01");
    // Onzin of de toekomst in de URL: gewoon de standaard.
    for (const wrong of ["2027-01", "2026-13", "abc"]) expect(calendarMonth(wrong, "2026-10-15", today)).toBe("2026-10-01");
  });
  it("bladert over een jaargrens en korte maanden heen", async () => {
    const { stepMonth } = await import("@/lib/history");
    expect(stepMonth("2026-01-01", -1)).toBe("2025-12-01");
    expect(stepMonth("2026-12-01", 1)).toBe("2027-01-01");
    expect(stepMonth("2027-02-01", 1)).toBe("2027-03-01");
  });
});
