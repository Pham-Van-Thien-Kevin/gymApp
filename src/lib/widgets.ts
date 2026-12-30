// Pure functies voor de widgets (geen database, geen React). De widgets in de app en
// die op je iPhone rekenen hiermee, zodat ze altijd hetzelfde cijfer tonen.
import { nextMonday, type StatusRow } from "@/lib/blocks";
import { addDays, formatDate, startOfWeek } from "@/lib/dates";
import { clientFlags } from "@/lib/flags";
import { isSchemaDay, weekScore, type SchemaInfo } from "@/lib/followup";
import type { Role } from "@/lib/roles";
import type { Checkin, MemberActivity, WorkoutStatus } from "@/lib/types";

// --- Kiezen welke widgets je ziet --------------------------------------------------

export const WIDGETS = {
  member: [
    { id: "volgende", label: "Volgende training" },
    { id: "blok", label: "Blok" },
    { id: "kracht", label: "Geschat 1RM" },
    { id: "gewicht", label: "Lichaamsgewicht" },
  ],
  trainer: [
    { id: "ringen", label: "Weekschijf" },
    { id: "vandaag", label: "Vandaag" },
    { id: "aandacht", label: "Aandacht nodig" },
  ],
} as const satisfies Record<Role, readonly { id: string; label: string }[]>;

/** Een cookie en geen localStorage: zo weet de server al bij het renderen wat hij moet tonen. */
export const widgetCookie = (role: Role) => `liftlog-widgets-${role}`;

/**
 * Uit de cookie ("blok.gewicht") welke widgets verborgen zijn. We bewaren wat VERBORGEN
 * is en niet wat zichtbaar is: een widget die er later bijkomt, zie je dan vanzelf.
 */
export function hiddenWidgets(cookie: string | undefined): string[] {
  return cookie ? cookie.split(".") : [];
}

// --- Cijfers -------------------------------------------------------------------------

/** De week van een sporter: gedaan tegenover gepland, en welke dagen. */
export function memberWeek(rows: StatusRow[], programDays: number, today: string) {
  const week = rows.filter((row) => row.date >= startOfWeek(today) && row.date < nextMonday(today));
  const done = week.filter((row) => row.status === "completed").map((row) => row.date);
  const planned = week.filter((row) => row.status === "planned").map((row) => row.date);
  // Gepland = alles wat er deze week staat (gedaan + nog te doen), of het aantal
  // dagen in het schema van je trainer als dat meer is.
  return { done, planned, total: Math.max(week.length, programDays) };
}

export type ClientWeek = {
  activity: MemberActivity;
  sessions: { date: string; status: WorkoutStatus }[];
  schema: SchemaInfo;
  checkins: Pick<Checkin, "week_start">[];
};

/** Alle cliënten van een trainer in een paar cijfers. */
export function trainerSummary(clients: ClientWeek[], today: string) {
  const monday = startOfWeek(today);
  const scores = clients.map((client) => weekScore(client.sessions, monday, client.schema));
  return {
    done: scores.reduce((sum, score) => sum + score.done, 0),
    total: scores.reduce((sum, score) => sum + score.total, 0),
    checkins: clients.filter((client) => client.checkins.some((checkin) => checkin.week_start === monday)).length,
    /** Wie traint vandaag? Al gedaan, of nog verwacht (gepland of volgens het schema). */
    today: clients.flatMap(({ activity, sessions, schema }) => {
      const now = sessions.filter((session) => session.date === today);
      const done = now.some((session) => session.status === "completed");
      return done || now.length > 0 || isSchemaDay(today, schema) ? [{ id: activity.member_id, name: activity.full_name, done }] : [];
    }),
    attention: clients.flatMap(({ activity }) => {
      const flags = clientFlags(activity, today);
      if (!flags.needsAttention) return [];
      const reason = flags.pain ? "pijn/klachten" : flags.daysSinceWorkout === null ? "nog niet getraind" : `${flags.daysSinceWorkout} dagen niet getraind`;
      return [{ id: activity.member_id, name: activity.full_name, reason }];
    }),
  };
}

// --- Weekschijf ----------------------------------------------------------------------------

export type RingValue = { id: "trainingen" | "sets" | "vandaag" | "checkin"; label: string; value: number; total: number };

/** Hoe vol is de boog, van 0 tot 1? Meer dan je doel blijft gewoon een volle boog. */
export const ringFraction = ({ value, total }: Pick<RingValue, "value" | "total">) => (total > 0 ? Math.min(1, value / total) : 0);

/** Een stuk van een boog, in graden vanaf het begin (links onderaan). Een hele boog is 270°. */
export type Arc = { from: number; to: number };
const SWEEP = 270;

/**
 * Welke stukken teken je? track = het spoor, fill = wat je al deed. Bij een doel van 2
 * tot 8 krijgt elke stap een eigen vakje, met een spleet ertussen die overal even breed
 * lijkt (dus meer graden op een kleinere straal). Anders is het één doorlopende boog.
 */
export function ringArcs(ring: Pick<RingValue, "value" | "total">, radius: number): { track: Arc[]; fill: Arc[] } {
  if (ring.total < 2 || ring.total > 8) {
    const fraction = ringFraction(ring);
    return { track: [{ from: 0, to: SWEEP }], fill: fraction > 0 ? [{ from: 0, to: SWEEP * fraction }] : [] };
  }
  const gap = (3 / radius) * (180 / Math.PI);
  const size = (SWEEP - gap * (ring.total - 1)) / ring.total;
  const track = Array.from({ length: ring.total }, (_, i) => ({ from: i * (size + gap), to: i * (size + gap) + size }));
  return { track, fill: track.slice(0, ring.value) };
}

type SetSession = { status: WorkoutStatus; workout_exercises: { target_sets: number | null; workout_sets: unknown[] }[] };

/**
 * Sets van deze week: gedaan tegenover gepland. Gepland = wat je deed plus wat er nog
 * klaarstaat, of de sets in het schema van je trainer als dat er meer zijn.
 */
export function weekSets(sessions: SetSession[], schemaSets: number) {
  const exercises = (status: WorkoutStatus) => sessions.filter((session) => session.status === status).flatMap((session) => session.workout_exercises);
  const done = exercises("completed").reduce((sum, exercise) => sum + exercise.workout_sets.length, 0);
  const planned = exercises("planned").reduce((sum, exercise) => sum + (exercise.target_sets ?? 0), 0);
  return { value: done, total: Math.max(done + planned, schemaSets) };
}

/** De ringen van een sporter. Alle drie gaan over deze week en starten maandag opnieuw. */
export function memberRings(week: { done: string[]; total: number }, sets: { value: number; total: number }, checkedIn: boolean): RingValue[] {
  return [
    { id: "trainingen", label: "Trainingen", value: week.done.length, total: week.total },
    { id: "sets", label: "Sets", ...sets },
    { id: "checkin", label: "Check-in", value: checkedIn ? 1 : 0, total: 1 },
  ];
}

/** De ringen van een trainer: al je cliënten samen. */
export function trainerRings(summary: ReturnType<typeof trainerSummary>, clients: number): RingValue[] {
  return [
    { id: "trainingen", label: "Deze week", value: summary.done, total: summary.total },
    { id: "vandaag", label: "Vandaag", value: summary.today.filter((client) => client.done).length, total: summary.today.length },
    { id: "checkin", label: "Check-ins", value: summary.checkins, total: clients },
  ];
}

// --- iPhone-widget --------------------------------------------------------------------

/**
 * Wat de iPhone-widget krijgt (als JSON van /widget-data). De tekst is hier al klaar:
 * het script op je iPhone moet enkel tekenen, en weet niets van schema's of rollen.
 */
export type PhoneWidget = {
  /** Van buiten naar binnen. */
  rings: RingValue[];
  title: string;
  lines: { text: string; detail: string }[];
  days: { label: string; state: "gedaan" | "gepland" | "leeg"; today: boolean }[];
  /** Pagina die opent als je op de widget tikt. */
  path: string;
};

export function phoneDays(today: string, done: string[], planned: string[]): PhoneWidget["days"] {
  const monday = startOfWeek(today);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => ({
    label: formatDate(day, { weekday: "short" }),
    state: done.includes(day) ? "gedaan" : planned.includes(day) ? "gepland" : "leeg",
    today: day === today,
  }));
}
