import "server-only";
// Haalt op wat de iPhone-widget toont, met de bestaande queries uit lib/data.ts.
import { loadClient } from "@/app/trainer/opvolging/load";
import type { Profile } from "@/lib/auth";
import { getActiveAssignment, getCheckins, getMemberActivity, getWorkoutDates, getWorkoutDetail, getWorkouts, getWorkoutStatuses } from "@/lib/data";
import { addDays, startOfWeek, todayISO } from "@/lib/dates";
import { formatTarget, pickTodaysDay, weekdayLabel } from "@/lib/program";
import { weeklyStreak } from "@/lib/stats";
import type { ProgramDay } from "@/lib/types";
import { memberRings, memberWeek, phoneDays, trainerRings, trainerSummary, weekSets, type ClientWeek, type PhoneWidget } from "@/lib/widgets";

/** De cliënten van deze trainer met hun sessies en check-ins van deze week. */
export async function getClientWeeks(trainerId: string, today: string) {
  const monday = startOfWeek(today);
  const activity = (await getMemberActivity()).filter((client) => client.trainer_id === trainerId);
  return Promise.all(activity.map(async (client) => ({ ...(await loadClient(client, { from: monday, until: addDays(monday, 6) })), activity: client })));
}

/** De drie ringen van een sporter. Voor de sets lezen we de trainingen van deze week in detail. */
export async function getMemberRings(id: string, week: { done: string[]; total: number }, schema: ProgramDay[], today: string) {
  const monday = startOfWeek(today);
  const [workouts, checkins] = await Promise.all([getWorkouts(id, { until: addDays(monday, 6), limit: 14 }), getCheckins(id, 1)]);
  const details = await Promise.all(workouts.items.filter((workout) => workout.date >= monday).map((workout) => getWorkoutDetail(workout.id)));
  const schemaSets = schema.flatMap((day) => day.program_exercises).reduce((sum, exercise) => sum + (exercise.optional ? 0 : (exercise.target_sets ?? 0)), 0);
  return memberRings(week, weekSets(details.filter((detail) => detail !== null), schemaSets), checkins[0]?.week_start === monday);
}

export function getPhoneWidget(profile: Profile): Promise<PhoneWidget> {
  return profile.role === "trainer" ? trainerWidget(profile.id) : memberWidget(profile.id);
}

async function memberWidget(id: string): Promise<PhoneWidget> {
  const today = todayISO();
  const [assignment, dates, statuses] = await Promise.all([
    getActiveAssignment(id),
    getWorkoutDates(id, addDays(today, -400)),
    getWorkoutStatuses(id, startOfWeek(today)),
  ]);
  const days = assignment?.program.program_days ?? [];
  const week = memberWeek(statuses, days.length, today);
  const plan = pickTodaysDay(days, today, dates.find((workout) => workout.program_day_id)?.program_day_id ?? null);
  const streak = weeklyStreak(dates.map((workout) => workout.date), today);
  const rings = await getMemberRings(id, week, days, today);
  const day = plan.kind === "training" ? plan.day : plan.kind === "rest" ? plan.next : null;

  let title = "Klaar om te trainen?";
  if (week.done.includes(today)) title = streak > 1 ? `✓ Getraind · ${streak} weken op rij` : "✓ Vandaag getraind";
  else if (plan.kind === "training") title = plan.day.name;
  else if (plan.kind === "rest") title = `Rustdag · ${weekdayLabel(plan.next.weekday)?.toLowerCase()}: ${plan.next.name}`;

  return {
    rings,
    title,
    lines: (day?.program_exercises ?? []).slice(0, 4).map((exercise) => ({ text: exercise.exercise?.name ?? "Oefening", detail: formatTarget(exercise) })),
    days: phoneDays(today, week.done, week.planned),
    path: "/app",
  };
}

async function trainerWidget(id: string): Promise<PhoneWidget> {
  const today = todayISO();
  const clients: ClientWeek[] = await getClientWeeks(id, today);
  const summary = trainerSummary(clients, today);
  const sessions = clients.flatMap((client) => client.sessions);
  const datesOf = (status: "completed" | "planned") => sessions.filter((session) => session.status === status).map((session) => session.date);
  const trained = summary.today.filter((client) => client.done).length;
  return {
    rings: trainerRings(summary, clients.length),
    title: summary.today.length > 0 ? `Vandaag ${trained}/${summary.today.length} getraind` : "Vandaag traint niemand",
    // Eerst wie aandacht nodig heeft, dan wie vandaag traint.
    lines: [
      ...summary.attention.map((client) => ({ text: `▲ ${client.name}`, detail: client.reason })),
      ...summary.today.map((client) => ({ text: `${client.done ? "✓" : "○"} ${client.name}`, detail: client.done ? "getraind" : "nog te doen" })),
    ].slice(0, 4),
    days: phoneDays(today, datesOf("completed"), datesOf("planned")),
    path: "/trainer",
  };
}
