import { readFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { describe, expect, it } from "vitest";
import type { MemberActivity } from "@/lib/types";
import { hiddenWidgets, memberRings, memberWeek, phoneDays, ringArcs, ringFraction, trainerRings, trainerSummary, weekSets, type ClientWeek, type PhoneWidget } from "@/lib/widgets";

const today = "2026-12-30"; // woensdag

describe("widgets", () => {
  it("leest verborgen widgets uit de cookie", () => {
    expect(hiddenWidgets(undefined)).toEqual([]);
    expect(hiddenWidgets("blok.gewicht")).toEqual(["blok", "gewicht"]);
  });

  it("telt enkel deze week", () => {
    const rows = [
      { date: "2026-12-27", status: "completed" as const },
      { date: "2026-12-28", status: "completed" as const },
      { date: "2026-12-31", status: "planned" as const },
      { date: "2027-01-04", status: "planned" as const },
    ];
    expect(memberWeek(rows, 4, today)).toEqual({ done: ["2026-12-28"], planned: ["2026-12-31"], total: 4 });
    expect(memberWeek(rows, 0, today).total).toBe(2);
    expect(phoneDays(today, ["2026-12-28"], ["2026-12-31"]).map((day) => day.state)).toEqual(["gedaan", "leeg", "leeg", "gepland", "leeg", "leeg", "leeg"]);
  });

  it("vat alle cliënten samen", () => {
    const activity = (name: string, change: Partial<MemberActivity>) =>
      ({ member_id: name, full_name: name, last_workout_date: today, last_checkin_pain: null, ...change }) as MemberActivity;
    const clients: ClientWeek[] = [
      { activity: activity("An", {}), sessions: [{ date: today, status: "completed" }], schema: null, checkins: [{ week_start: "2026-12-28" }] },
      // Woensdag = weekdag 2: volgens het schema traint Bo vandaag.
      { activity: activity("Bo", { last_workout_date: "2026-12-20" }), sessions: [], schema: { start: "2026-12-01", weekdays: [2, 4] }, checkins: [] },
      { activity: activity("Cas", { last_checkin_pain: "BAD" }), sessions: [], schema: null, checkins: [] },
    ];
    expect(trainerSummary(clients, today)).toEqual({
      done: 1,
      total: 3,
      checkins: 1,
      today: [
        { id: "An", name: "An", done: true },
        { id: "Bo", name: "Bo", done: false },
      ],
      attention: [
        { id: "Bo", name: "Bo", reason: "10 dagen niet getraind" },
        { id: "Cas", name: "Cas", reason: "pijn/klachten" },
      ],
    });
  });
});

describe("weekschijf", () => {
  it("vult nooit meer dan een volle boog, en blijft leeg zonder doel", () => {
    expect(ringFraction({ value: 1, total: 4 })).toBe(0.25);
    expect(ringFraction({ value: 6, total: 4 })).toBe(1);
    expect(ringFraction({ value: 3, total: 0 })).toBe(0);
  });

  it("maakt een vakje per training bij een klein doel, anders één boog", () => {
    const small = ringArcs({ value: 2, total: 4 }, 42);
    expect([small.track.length, small.fill.length]).toEqual([4, 2]);
    expect(small.track[3].to).toBeCloseTo(270);
    expect(small.track[1].from).toBeGreaterThan(small.track[0].to);
    expect(ringArcs({ value: 9, total: 8 }, 42).fill).toHaveLength(8);
    expect(ringArcs({ value: 30, total: 60 }, 30)).toEqual({ track: [{ from: 0, to: 270 }], fill: [{ from: 0, to: 135 }] });
    expect(ringArcs({ value: 0, total: 1 }, 18).fill).toEqual([]);
  });

  it("telt gedane sets tegenover het schema of wat er klaarstaat", () => {
    const sessions = [
      { status: "completed" as const, workout_exercises: [{ target_sets: 5, workout_sets: [1, 2, 3] }, { target_sets: 3, workout_sets: [1, 2] }] },
      { status: "planned" as const, workout_exercises: [{ target_sets: 4, workout_sets: [] }, { target_sets: null, workout_sets: [] }] },
    ];
    expect(weekSets(sessions, 0)).toEqual({ value: 5, total: 9 });
    expect(weekSets(sessions, 40)).toEqual({ value: 5, total: 40 });
  });

  it("maakt de ringen van een trainer", () => {
    const rings = trainerRings({ done: 3, total: 6, checkins: 2, today: [{ id: "a", name: "An", done: true }, { id: "b", name: "Bo", done: false }], attention: [] }, 3);
    expect(rings.map(({ value, total }) => [value, total])).toEqual([[3, 6], [1, 2], [2, 3]]);
  });
});

// Het script draait enkel in Scriptable. Hier bootsen we die app na: genoeg om te
// controleren wat het ophaalt, bewaart en op het scherm zet.
describe("iPhone-script", () => {
  const source = readFileSync("public/liftlog-widget.js", "utf8")
    .replace("__APP_URL__", "https://app.test")
    .replace("__SUPABASE_URL__", "https://project.supabase.co")
    .replace("__SUPABASE_KEY__", "publiek");
  const data: PhoneWidget = {
    rings: memberRings({ done: ["2026-12-28", "2026-12-29"], total: 4 }, { value: 30, total: 60 }, false), title: "Dag 2", lines: [{ text: "Squat", detail: "3 × 5" }], days: phoneDays(today, ["2026-12-28"], []), path: "/app",
  };

  async function run(family: string, store: Record<string, string>, respond: (url: string) => { status: number; json: unknown }) {
    const texts: string[] = [];
    let images = 0;
    const requests: { url: string; headers: Record<string, string> }[] = [];
    class Stack {
      addText(text: string) { texts.push(text); return { centerAlignText() {} }; }
      addStack() { return new Stack(); }
      addSpacer() {}
      addImage() { images += 1; return {}; }
      layoutVertically() {}
      centerAlignContent() {}
    }
    class FakeRequest {
      headers: Record<string, string> = {};
      response = { statusCode: 0 };
      constructor(private url: string) {}
      async loadJSON() {
        requests.push({ url: this.url, headers: this.headers });
        const { status, json } = respond(this.url);
        this.response.statusCode = status;
        return json;
      }
    }
    const scriptable = {
      Color: class {
        constructor(hex: string) { if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`Geen kleur: ${hex}`); }
      },
      Size: class {},
      Point: class {
        constructor(...sides: number[]) { if (sides.some((side) => !Number.isFinite(side))) throw new Error("Geen getal"); }
      },
      Path: class { move() {} addLine() {} },
      DrawContext: class { setStrokeColor() {} setLineWidth() {} addPath() {} strokePath() {} getImage() { return {}; } },
      Font: { boldSystemFont: () => ({}), systemFont: () => ({}) },
      Keychain: { contains: (k: string) => k in store, get: (k: string) => store[k], set: (k: string, v: string) => void (store[k] = v), remove: (k: string) => void delete store[k] },
      Data: { fromString: (text: string) => ({ toBase64String: () => Buffer.from(text).toString("base64") }) },
      Script: { name: () => "Liftlog", setWidget: () => {}, complete: () => {} },
      config: { runsInWidget: true, runsInAccessoryWidget: false, widgetFamily: family },
      ListWidget: Stack,
      Request: FakeRequest,
      Alert: class {},
    };
    const AsyncFunction = (async () => {}).constructor as new (...args: string[]) => (...args: unknown[]) => Promise<void>;
    await new AsyncFunction(...Object.keys(scriptable), source)(...Object.values(scriptable));
    return { texts, requests, images };
  }

  const session = (secondsLeft: number) => JSON.stringify({ access_token: "a.b.c", refresh_token: "oud", expires_at: Math.floor(Date.now() / 1000) + secondsLeft });

  it.each(["small", "medium", "large", "accessoryInline", "accessoryRectangular"])("tekent %s", async (family) => {
    const { texts, requests } = await run(family, { "liftlog-session": session(3000) }, () => ({ status: 200, json: data }));
    expect(texts.join("|")).toContain("2/4");
    expect(requests.map((request) => request.url)).toEqual(["https://app.test/widget-data"]);
  });

  it.each([["small", 1], ["medium", 1], ["accessoryCircular", 1], ["accessoryInline", 0]])("tekent de weekschijf op %s: %i", async (family, count) => {
    expect((await run(family, { "liftlog-session": session(3000) }, () => ({ status: 200, json: data }))).images).toBe(count);
  });

  it("maakt een cookie die de server als sessie herkent", async () => {
    const { requests } = await run("small", { "liftlog-session": session(3000) }, () => ({ status: 200, json: data }));
    const [name, value] = requests[0].headers.Cookie.split("=");
    const server = createServerClient("https://project.supabase.co", "publiek", { cookies: { getAll: () => [{ name, value }], setAll() {} } });
    expect((await server.auth.getSession()).data.session?.access_token).toBe("a.b.c");
  });

  it("vernieuwt een sessie die bijna voorbij is", async () => {
    const store = { "liftlog-session": session(60) };
    await run("small", store, (url) => (url.includes("/token") ? { status: 200, json: { access_token: "n", refresh_token: "nieuw", expires_in: 3600 } } : { status: 200, json: data }));
    expect(JSON.parse(store["liftlog-session"]).refresh_token).toBe("nieuw");
  });

  it("vraagt om in te loggen als de sessie weg is, en toont anders de vorige gegevens", async () => {
    const expired: Record<string, string> = { "liftlog-session": session(-60) };
    expect((await run("small", expired, () => ({ status: 400, json: {} }))).texts).toContain("Tik om in te loggen");
    expect(expired["liftlog-session"]).toBeUndefined();
    const offline = { "liftlog-session": session(3000), "liftlog-data": JSON.stringify(data) };
    const { texts } = await run("small", offline, () => { throw new Error("offline"); });
    expect(texts).toEqual(expect.arrayContaining(["2/4", "Geen verbinding: vorige gegevens"]));
  });
});
