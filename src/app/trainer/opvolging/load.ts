// Haalt op wat de opvolging van één cliënt nodig heeft, met de bestaande queries uit
// lib/data.ts. Gedeeld door de opvolgpagina, het overzicht en de cliëntpagina.
import { getActiveAssignment, getCheckins, getTrainingBlocks, getWorkoutDetail, getWorkouts } from "@/lib/data";
import { addDays, startOfWeek, todayISO } from "@/lib/dates";
import { clientPeriods, type FollowupQuery } from "@/lib/followup";
import type { MemberActivity } from "@/lib/types";
import type { ClientData } from "./views";

type Options = {
  /** Trainingen in deze periode (beide dagen inbegrepen). Zonder "from" alles tot en met "until". */
  from?: string;
  until: string;
  /** Hoeveel blokken (of maanden) je wil zien; 0 = geen. De trainingen van die blokken komen dan ook mee. */
  periods?: number;
  /** Van welke dag wil je ook de oefeningen en sets? */
  detailsOf?: string;
};

/** Wat heeft deze weergave nodig? allPeriods: alle blokken (één cliënt) of enkel het huidige (iedereen). */
export function loadOptions({ view, date, client }: FollowupQuery, allPeriods = client !== null): Options {
  if (view === "dag") return { from: date, until: date, detailsOf: date };
  if (view === "blok") return { until: todayISO(), periods: allPeriods ? Infinity : 1 };
  const monday = startOfWeek(date);
  return { from: monday, until: addDays(monday, 6) };
}

export async function loadClient(member: MemberActivity, { from, until, periods: count = 0, detailsOf }: Options): Promise<ClientData> {
  const id = member.member_id;
  const today = todayISO();
  const blocks = count > 0 ? await getTrainingBlocks(id) : [];
  const periods = count > 0 ? clientPeriods(blocks, today).slice(0, count) : [];
  // Het einde van het nieuwste blok kan na "until" liggen: neem de laatste van de twee.
  const blockEnd = periods[0] ? addDays(periods[0].mondays.at(-1)!, 6) : until;
  const [assignment, workouts, checkins] = await Promise.all([
    getActiveAssignment(id),
    // Nieuwste eerst. Een week telt nooit 30 sessies; voor blokken gaan we ver genoeg terug.
    getWorkouts(id, { until: blockEnd > until ? blockEnd : until, limit: count > 0 ? 500 : 30 }),
    getCheckins(id, 60),
  ]);
  const sessions = workouts.items.filter((workout) => !from || workout.date >= from);
  const details = await Promise.all(sessions.filter((session) => session.date === detailsOf).map((session) => getWorkoutDetail(session.id)));
  return {
    id,
    name: member.full_name,
    lastWorkout: member.last_workout_date,
    sessions,
    details: details.filter((detail) => detail !== null),
    checkins,
    periods,
    hasBlocks: blocks.length > 0,
    schema: assignment && { start: assignment.start_date, weekdays: assignment.program.program_days.map((program) => program.weekday) },
    schemaDays: assignment?.program.program_days ?? [],
  };
}
