import "server-only";
// Leesfuncties voor de database, gedeeld door de gebruikersapp en het
// trainerdashboard. Geen enkele functie controleert zelf "mag dit?": dat doet
// RLS in Postgres. Vraagt een trainer data van iemand die niet zijn cliënt is,
// dan krijgt hij gewoon niets terug.
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { currentBlock, withBlockRpe, type BlockSettings } from "@/lib/program";
import { currentBlockTab, isExpiredBlock, type StatusRow } from "@/lib/blocks";
import type { ExportData, ExportWorkout } from "@/lib/export";
import { suggestFromTarget } from "@/lib/rpe";
import type { HistoryFilter } from "@/lib/history";
import { buildProgressSeries, pickReferenceE1rm } from "@/lib/stats";
import type {
  ActiveAssignment,
  AdjacentWorkout,
  AppNotification,
  BodyMetric,
  Checkin,
  Exercise,
  LiftStats,
  MemberActivity,
  PreviousPerformance,
  ProgramDay,
  ProgramExercise,
  SetLogRow,
  StrengthTest,
  TrainingBlock,
  WorkoutDetail,
  WorkoutListItem,
  WorkoutStatus,
} from "@/lib/types";

/** Gooit een duidelijke fout zodat error.tsx die kan tonen. */
function fail(context: string, error: { message: string }): never {
  throw new Error(`${context}: ${error.message}`);
}

const PROGRAM_SELECT = `
  id, name, description, block_weeks, rpe_start, rpe_end,
  program_days (
    id, name, position, weekday,
    program_exercises (
      id, position, target_sets, target_reps, target_rpe, notes, optional,
      exercise:exercises ( id, name, category, equipment )
    )
  )`;

/** Sorteer dagen en oefeningen op hun positie (PostgREST garandeert geen volgorde). */
export function sortProgramDays(days: ProgramDay[]): ProgramDay[] {
  return [...days]
    .sort((a, b) => a.position - b.position)
    .map((day) => ({
      ...day,
      program_exercises: [...day.program_exercises].sort((a, b) => a.position - b.position),
    }));
}

export async function getExercises(): Promise<Exercise[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .select("id, name, category, equipment, created_by")
    .order("name");
  if (error) fail("Oefeningen laden", error);
  return data;
}

export async function getActiveAssignment(memberId: string): Promise<ActiveAssignment | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("program_assignments")
    .select(`id, start_date, program:programs ( ${PROGRAM_SELECT} )`)
    .eq("member_id", memberId)
    .eq("active", true)
    .maybeSingle();
  if (error) fail("Schema laden", error);
  if (!data?.program) return null;
  const assignment = data as unknown as Omit<ActiveAssignment, "block">;
  // Blokopbouw: de RPE van deze week vervangt de vaste RPE. Op één plek, zodat
  // het schema, de logger en de voorgestelde gewichten allemaal dezelfde RPE gebruiken.
  const block = currentBlock(numericBlock(assignment.program), assignment.start_date, todayISO());
  return {
    ...assignment,
    block,
    program: { ...assignment.program, program_days: withBlockRpe(sortProgramDays(assignment.program.program_days), block) },
  };
}

/** Per cliënt: hoeveel sessies per week staan er in het actieve schema? (Voor "2 / 4 deze week".) */
export async function getPlannedSessionsPerWeek(): Promise<Record<string, number>> {
  const supabase = await createClient();
  // RLS geeft een trainer enkel de schema's van eigen cliënten.
  const { data, error } = await supabase
    .from("program_assignments")
    .select("member_id, program:programs ( program_days(count) )")
    .eq("active", true);
  if (error) fail("Schema's laden", error);
  return Object.fromEntries(
    (data as unknown as { member_id: string; program: { program_days: { count: number }[] } | null }[]).map((row) => [
      row.member_id,
      row.program?.program_days?.[0]?.count ?? 0,
    ]),
  );
}

export async function getProgramDay(dayId: string): Promise<ProgramDay | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("program_days")
    .select(
      `id, name, position, weekday,
       program_exercises ( id, position, target_sets, target_reps, target_rpe, notes, optional,
         exercise:exercises ( id, name, category, equipment ) )`,
    )
    .eq("id", dayId)
    .maybeSingle();
  if (error) fail("Schemadag laden", error);
  return data ? sortProgramDays([data as unknown as ProgramDay])[0] : null;
}

export async function getMemberActivity(memberId?: string): Promise<MemberActivity[]> {
  const supabase = await createClient();
  let query = supabase.from("member_activity").select("*").order("full_name");
  if (memberId) query = query.eq("member_id", memberId);
  const { data, error } = await query;
  if (error) fail("Activiteit laden", error);
  return data;
}

export async function getWorkoutDates(memberId: string, since: string): Promise<{ date: string; program_day_id: string | null }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select("date, program_day_id")
    .eq("member_id", memberId)
    .eq("status", "completed")
    .gte("date", since)
    .order("date", { ascending: false });
  if (error) fail("Trainingen laden", error);
  return data;
}

export async function getWorkouts(
  memberId: string,
  {
    limit = 20,
    offset = 0,
    until,
    filter = "alles",
    exerciseId = null,
  }: {
    limit?: number;
    offset?: number;
    /** Enkel tot en met deze datum (de toekomst apart tonen). */
    until?: string;
    /** Filter uit de historiek (zie lib/history.ts). */
    filter?: HistoryFilter;
    /** Enkel trainingen waarin deze oefening voorkomt. */
    exerciseId?: string | null;
  } = {},
): Promise<{ items: WorkoutListItem[]; total: number }> {
  const supabase = await createClient();
  // "workout_exercises(count)" laat PostgREST tellen in plaats van alle rijen op te halen.
  // De filters koppelen dezelfde tabellen nog eens onder een eigen naam: "!inner" houdt
  // enkel trainingen met zo'n rij over, en "is null" enkel trainingen zonder.
  let select =
    "id, date, title, status, duration_minutes, import_batch_id, import_batch:import_batches(sheet_tab), workout_exercises(count), workout_feedback(count)";
  if (exerciseId) select += ", by_exercise:workout_exercises!inner(exercise_id)";
  if (filter === "feedback") select += ", with_feedback:workout_feedback!inner(id)";
  if (filter === "zonder-feedback") select += ", without_feedback:workout_feedback(id)";

  let query = supabase.from("workouts").select(select, { count: "exact" }).eq("member_id", memberId);
  if (until) query = query.lte("date", until);
  if (exerciseId) query = query.eq("by_exercise.exercise_id", exerciseId);
  if (filter === "gedaan" || filter === "zonder-feedback") query = query.eq("status", "completed");
  if (filter === "gepland") query = query.eq("status", "planned");
  if (filter === "zonder-feedback") query = query.is("without_feedback", null);
  const { data, error, count } = await query
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) fail("Historiek laden", error);

  // De select-tekst is samengesteld, dus de types van supabase-js gelden niet meer: zelf vastleggen.
  type Row = {
    id: string;
    date: string;
    title: string | null;
    status: WorkoutListItem["status"];
    duration_minutes: number | null;
    import_batch_id: string | null;
    import_batch: { sheet_tab: string } | null;
    workout_exercises: { count: number }[] | null;
    workout_feedback: { count: number }[] | null;
  };
  const items = (data as unknown as Row[]).map((row) => ({
    id: row.id,
    date: row.date,
    title: row.title,
    status: row.status,
    duration_minutes: row.duration_minutes,
    import_batch_id: row.import_batch_id,
    sheet_tab: row.import_batch?.sheet_tab ?? null,
    exercise_count: row.workout_exercises?.[0]?.count ?? 0,
    feedback_count: row.workout_feedback?.[0]?.count ?? 0,
  }));
  return { items, total: count ?? items.length };
}

/**
 * De training net ervoor (ouder) en net erna (nieuwer), in dezelfde volgorde als
 * de historiek: op datum, en op dezelfde dag op tijdstip van aanmaken.
 */
export async function getAdjacentWorkouts(
  memberId: string,
  workout: { date: string; created_at: string },
  { until }: { /** Niets na deze datum (de trainer ziet de toekomst apart). */ until?: string } = {},
): Promise<{ older: AdjacentWorkout | null; newer: AdjacentWorkout | null }> {
  const supabase = await createClient();
  // Waarden met punten en dubbelpunten (een tijdstip) staan tussen aanhalingstekens in or().
  const { date, created_at } = workout;
  let newerQuery = supabase
    .from("workouts")
    .select("id, date, title")
    .eq("member_id", memberId)
    .or(`date.gt.${date},and(date.eq.${date},created_at.gt."${created_at}")`);
  if (until) newerQuery = newerQuery.lte("date", until);
  const [older, newer] = await Promise.all([
    supabase
      .from("workouts")
      .select("id, date, title")
      .eq("member_id", memberId)
      .or(`date.lt.${date},and(date.eq.${date},created_at.lt."${created_at}")`)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    newerQuery.order("date").order("created_at").limit(1).maybeSingle(),
  ]);
  if (older.error) fail("Vorige training laden", older.error);
  if (newer.error) fail("Volgende training laden", newer.error);
  return { older: older.data, newer: newer.data };
}

/** Je huidige blok: de nieuwste maandtab waarvan je al een sessie afwerkte (zie currentBlockTab). */
export async function getCurrentBlockTab(memberId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select("date, status, title, planned_title, planned_tab, import_batch:import_batches ( sheet_tab )")
    .eq("member_id", memberId)
    .eq("status", "completed");
  if (error) fail("Blok laden", error);
  return currentBlockTab((data as unknown as BlockRow[]).map(toStatusRow));
}

/**
 * Geplande sessies die je nog kan afwerken (vroegste eerst): alles uit je huidige
 * blok en nieuwere blokken. Sessies uit een ouder blok zijn verlopen.
 */
export async function getPlannedWorkouts(memberId: string, limit = 8): Promise<{ items: WorkoutListItem[]; total: number }> {
  const supabase = await createClient();
  const [{ data, error }, current] = await Promise.all([
    supabase
      .from("workouts")
      .select("id, date, title, status, duration_minutes, import_batch_id, import_batch:import_batches(sheet_tab), workout_exercises(count)")
      .eq("member_id", memberId)
      .eq("status", "planned")
      .order("date")
      .limit(200),
    getCurrentBlockTab(memberId),
  ]);
  if (error) fail("Geplande trainingen laden", error);

  const open = data
    .map((row) => ({
      id: row.id,
      date: row.date,
      title: row.title,
      status: row.status,
      duration_minutes: row.duration_minutes,
      import_batch_id: row.import_batch_id,
      sheet_tab: (row.import_batch as unknown as { sheet_tab: string } | null)?.sheet_tab ?? null,
      exercise_count: row.workout_exercises?.[0]?.count ?? 0,
      feedback_count: 0,
    }))
    .filter((item) => !isExpiredBlock(item.sheet_tab, current));
  return { items: open.slice(0, limit), total: open.length };
}

export async function getWorkoutDetail(workoutId: string): Promise<WorkoutDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select(
      `id, member_id, date, created_at, title, status, duration_minutes, notes,
       workout_exercises ( id, position, target_sets, target_reps, target_intensity, actual_rpe, notes, optional, performed, raw, coach_weight,
         exercise:exercises ( id, name ),
         workout_sets ( id, set_number, reps, weight, rpe, reps_estimated ) ),
       cardio_entries ( id, type, duration_minutes ),
       workout_feedback ( id, message, created_at, trainer_id, trainer:profiles ( full_name ) ),
       import_batch:import_batches ( sheet_tab, block_description )`,
    )
    .eq("id", workoutId)
    .maybeSingle();
  if (error) fail("Training laden", error);
  if (!data) return null;

  const workout = data as unknown as WorkoutDetail;
  workout.workout_exercises.sort((a, b) => a.position - b.position);
  workout.workout_exercises.forEach((we) => we.workout_sets.sort((a, b) => a.set_number - b.set_number));
  workout.workout_feedback.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return workout;
}

export async function getSetLog(memberId: string, exerciseId: string): Promise<SetLogRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("set_log")
    .select("exercise_id, workout_id, date, set_number, reps, weight, rpe, reps_estimated")
    .eq("member_id", memberId)
    .eq("exercise_id", exerciseId)
    .order("date");
  if (error) fail("Progressie laden", error);
  return data;
}

/** Zoals getSetLog, maar voor meerdere oefeningen tegelijk (één query met "in"). */
export async function getSetLogs(memberId: string, exerciseIds: string[]): Promise<SetLogRow[]> {
  if (exerciseIds.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("set_log")
    .select("exercise_id, workout_id, date, set_number, reps, weight, rpe, reps_estimated")
    .eq("member_id", memberId)
    .in("exercise_id", exerciseIds)
    .order("date");
  if (error) fail("Progressie laden", error);
  return data;
}

/** Oefeningen die deze member ooit uitvoerde, meest gelogde eerst. */
export async function getLoggedExercises(memberId: string): Promise<{ id: string; name: string; count: number }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_exercises")
    .select("exercise:exercises ( id, name ), workouts!inner ( member_id, status )")
    .eq("workouts.member_id", memberId)
    .eq("workouts.status", "completed")
    .eq("performed", true)
    .limit(5000);
  if (error) fail("Oefeningen laden", error);

  const counts = new Map<string, { id: string; name: string; count: number }>();
  for (const row of data as unknown as { exercise: { id: string; name: string } | null }[]) {
    if (!row.exercise) continue;
    const entry = counts.get(row.exercise.id) ?? { ...row.exercise, count: 0 };
    entry.count += 1;
    counts.set(row.exercise.id, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Per oefening de sets van de meest recente training waarin ze voorkwam. */
export async function getPreviousPerformances(
  memberId: string,
  exerciseIds: string[],
  beforeDate?: string,
  /** Deze training zelf niet meetellen (bij het herbekijken van een training). */
  excludeWorkoutId?: string,
): Promise<Record<string, PreviousPerformance>> {
  if (exerciseIds.length === 0) return {};
  const supabase = await createClient();
  let query = supabase
    .from("set_log")
    .select("exercise_id, workout_id, date, set_number, reps, weight, rpe")
    .eq("member_id", memberId)
    .in("exercise_id", exerciseIds)
    .order("date", { ascending: false })
    .order("set_number")
    .limit(1000);
  if (beforeDate) query = query.lte("date", beforeDate);
  if (excludeWorkoutId) query = query.neq("workout_id", excludeWorkoutId);
  const { data, error } = await query;
  if (error) fail("Vorige prestaties laden", error);

  const result: Record<string, PreviousPerformance & { workoutId: string }> = {};
  for (const row of data as SetLogRow[]) {
    const current = result[row.exercise_id];
    if (!current) {
      result[row.exercise_id] = { date: row.date, workoutId: row.workout_id, sets: [] };
    } else if (current.workoutId !== row.workout_id) {
      continue; // ouder: we tonen enkel de laatste training
    }
    result[row.exercise_id].sets.push({ reps: row.reps, weight: row.weight, rpe: row.rpe });
  }
  return Object.fromEntries(
    Object.entries(result).map(([id, { date, sets }]) => [id, { date, sets }]),
  );
}

/**
 * Per oefening: het referentie-1RM (voor het voorgestelde gewicht) en het beste
 * geschatte 1RM ooit (voor PR-meldingen). Eén query op set_log voor alle
 * oefeningen samen; het rekenwerk gebeurt in pure functies uit lib/stats.
 */
export async function getLiftStats(memberId: string, exerciseIds: string[], today: string): Promise<Record<string, LiftStats>> {
  if (exerciseIds.length === 0) return {};
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("set_log")
    .select("exercise_id, workout_id, date, set_number, reps, weight, rpe, reps_estimated")
    .eq("member_id", memberId)
    .in("exercise_id", exerciseIds)
    .not("weight", "is", null)
    .order("date");
  if (error) fail("Krachtgegevens laden", error);

  const byExercise = new Map<string, SetLogRow[]>();
  for (const row of data as SetLogRow[]) {
    byExercise.set(row.exercise_id, [...(byExercise.get(row.exercise_id) ?? []), row]);
  }

  const result: Record<string, LiftStats> = {};
  for (const [exerciseId, rows] of byExercise) {
    const history = buildProgressSeries(rows).map(({ date, e1rm }) => ({ date, e1rm }));
    const best = Math.max(0, ...history.map((point) => point.e1rm));
    result[exerciseId] = { reference: pickReferenceE1rm(history, today), best: best || null };
  }
  return result;
}

/**
 * Voorgesteld gewicht per schema-oefening (sleutel = program_exercise.id) voor
 * deze member: zijn geschat 1RM × het percentage voor het doel. Oefeningen
 * zonder geschiedenis of zonder doel-RPE krijgen geen gewicht.
 */
export async function getProgramLoads(
  memberId: string,
  programExercises: ProgramExercise[],
  today: string,
): Promise<Record<string, number>> {
  const exerciseIds = [...new Set(programExercises.flatMap((pe) => (pe.exercise ? [pe.exercise.id] : [])))];
  const stats = await getLiftStats(memberId, exerciseIds, today);
  const loads: Record<string, number> = {};
  for (const pe of programExercises) {
    const suggestion = pe.exercise ? suggestFromTarget(stats[pe.exercise.id]?.reference?.e1rm, pe.target_reps, pe.target_rpe) : null;
    if (suggestion) loads[pe.id] = suggestion.weight;
  }
  return loads;
}

export async function getStrengthTests(memberId: string): Promise<StrengthTest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strength_tests")
    .select("id, label, squat, bench, deadlift, total, tested_on")
    .eq("member_id", memberId);
  if (error) fail("Maxima laden", error);
  // "Blok 2" vóór "Blok 10": sorteer op het getal in het label.
  const blockNumber = (label: string) => Number(label.match(/\d+/)?.[0] ?? Number.MAX_SAFE_INTEGER);
  return [...data].sort(
    (a, b) => blockNumber(a.label) - blockNumber(b.label) || (a.tested_on ?? "").localeCompare(b.tested_on ?? ""),
  );
}

export async function getBodyMetrics(memberId: string): Promise<BodyMetric[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("body_metrics")
    .select("id, date, weight")
    .eq("member_id", memberId)
    .order("date");
  if (error) fail("Lichaamsgewicht laden", error);
  return data;
}

/** De blokken van een cliënt ("Blok 1", "Blok 2"…), oudste eerst. */
export async function getTrainingBlocks(memberId: string): Promise<TrainingBlock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("training_blocks")
    .select("id, number, start_date, weeks")
    .eq("member_id", memberId)
    .order("start_date");
  if (error) fail("Blokken laden", error);
  return data;
}

export async function getCheckins(memberId: string, limit = 12): Promise<Checkin[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weekly_checkins")
    .select("id, week_start, training, motivation, pain, overall_feeling, score, sessions_done, feedback, import_batch_id")
    .eq("member_id", memberId)
    .order("week_start", { ascending: false })
    .limit(limit);
  if (error) fail("Check-ins laden", error);
  return data;
}

export async function getImportBatches(memberId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("import_batches")
    .select("id, sheet_tab, source, block_description, created_at, workouts(count)")
    .eq("member_id", memberId)
    .order("created_at", { ascending: false });
  if (error) fail("Imports laden", error);
  return data.map((batch) => ({
    id: batch.id as string,
    sheet_tab: batch.sheet_tab as string,
    source: batch.source as string,
    block_description: batch.block_description as string | null,
    created_at: batch.created_at as string,
    workout_count: (batch.workouts?.[0]?.count ?? 0) as number,
  }));
}

/**
 * Alles voor de Excel-export van één sporter. Trainingen in blokken van 200:
 * Supabase geeft standaard maximaal 1000 rijen per verzoek terug.
 */
export async function getExportData(memberId: string, name: string): Promise<ExportData> {
  const supabase = await createClient();
  const workouts: ExportWorkout[] = [];
  for (let from = 0; ; from += 200) {
    const { data, error } = await supabase
      .from("workouts")
      .select(
        `date, title, status, duration_minutes, notes,
         workout_exercises ( position, target_sets, target_reps, target_intensity, actual_rpe, notes, optional, performed,
           exercise:exercises ( id, name ),
           workout_sets ( set_number, reps, weight, rpe ) ),
         cardio_entries ( type, duration_minutes )`,
      )
      .eq("member_id", memberId)
      .order("date")
      .order("created_at")
      .range(from, from + 199);
    if (error) fail("Export laden", error);
    for (const workout of data as unknown as ExportWorkout[]) {
      workout.workout_exercises.sort((a, b) => a.position - b.position);
      workout.workout_exercises.forEach((we) => we.workout_sets.sort((a, b) => a.set_number - b.set_number));
      workouts.push(workout);
    }
    if (data.length < 200) break;
  }

  const [strengthTests, bodyMetrics, checkins] = await Promise.all([
    getStrengthTests(memberId),
    getBodyMetrics(memberId),
    getCheckins(memberId, 1000),
  ]);
  // Oud → nieuw, net zoals de trainingen.
  return { name, workouts, strengthTests, bodyMetrics: [...bodyMetrics].sort((a, b) => a.date.localeCompare(b.date)), checkins: [...checkins].reverse() };
}

/** Je laatste meldingen, nieuwste eerst (RLS: enkel de jouwe). */
export async function getNotifications(limit = 30): Promise<AppNotification[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) fail("Meldingen laden", error);
  return data as AppNotification[];
}

/** Aantal ongelezen meldingen voor de bel. head: true = enkel tellen, geen rijen ophalen. */
export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  // Een fout bij de bel mag nooit de hele pagina breken: dan gewoon 0.
  return error ? 0 : (count ?? 0);
}

/**
 * Datum, status en (bij een import) de maandtab en titel van je trainingen sinds
 * een datum: genoeg voor het maandoverzicht en de teller op Home.
 */
export async function getWorkoutStatuses(memberId: string, since: string): Promise<StatusRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select("date, status, title, planned_title, planned_tab, import_batch:import_batches ( sheet_tab )")
    .eq("member_id", memberId)
    .gte("date", since)
    .order("date");
  if (error) fail("Maandoverzicht laden", error);
  return (data as unknown as BlockRow[]).map(toStatusRow);
}

/** Postgres numeric komt soms als tekst binnen: altijd naar getallen omzetten. */
export function numericBlock(program: BlockSettings): BlockSettings {
  const num = (value: number | string | null) => (value === null ? null : Number(value));
  return { block_weeks: num(program.block_weeks), rpe_start: num(program.rpe_start), rpe_end: num(program.rpe_end) };
}

type BlockRow = {
  date: string;
  status: WorkoutStatus;
  title: string | null;
  planned_title: string | null;
  planned_tab: string | null;
  import_batch: { sheet_tab: string } | null;
};

/**
 * Bij welk blok en welke week hoort een training? Uit de import, of (voor een in
 * de app afgewerkte sessie) uit wat log_workout bij het afwerken onthield.
 */
function toStatusRow(row: BlockRow): StatusRow {
  return {
    date: row.date,
    status: row.status,
    title: row.planned_title ?? row.title,
    sheetTab: row.import_batch?.sheet_tab ?? row.planned_tab,
  };
}

export type BlockWeekSession = { id: string; date: string; title: string; status: WorkoutStatus; exercise_count: number; session: number };

/** Alle sessies van één week uit een blok ("OCT2026", week 3), gedaan of niet, op sessienummer. */
export async function getBlockWeek(memberId: string, tab: string, week: number): Promise<BlockWeekSession[]> {
  const supabase = await createClient();
  const select = "id, date, status, title, planned_title, planned_tab, workout_exercises(count), import_batch:import_batches ( sheet_tab )";
  // Twee bronnen: nog gekoppeld aan de import, of al afgewerkt (planned_tab).
  const [fromImport, finished] = await Promise.all([
    supabase.from("workouts").select(select.replace("import_batches (", "import_batches!inner (")).eq("member_id", memberId).eq("import_batch.sheet_tab", tab),
    supabase.from("workouts").select(select).eq("member_id", memberId).eq("planned_tab", tab),
  ]);
  if (fromImport.error) fail("Week laden", fromImport.error);
  if (finished.error) fail("Week laden", finished.error);

  type Row = BlockRow & { id: string; workout_exercises: { count: number }[] };
  return [...(fromImport.data as unknown as Row[]), ...(finished.data as unknown as Row[])]
    .map((row) => {
      const title = row.planned_title ?? row.title ?? "";
      const match = title.match(/^Week\s+(\d+)\s*·\s*Sessie\s+(\d+)/);
      return { row, title, week: Number(match?.[1]), session: Number(match?.[2] ?? 0) };
    })
    .filter((item) => item.week === week)
    .map(({ row, title, session }) => ({
      id: row.id,
      date: row.date,
      title,
      status: row.status,
      exercise_count: row.workout_exercises?.[0]?.count ?? 0,
      session,
    }))
    .sort((a, b) => a.session - b.session);
}

/** Je automatisch bewaarde concept van de logger (of null). Enkel voor jezelf (RLS). */
export async function getWorkoutDraft(memberId: string): Promise<unknown> {
  const supabase = await createClient();
  const { data } = await supabase.from("workout_drafts").select("draft").eq("member_id", memberId).maybeSingle();
  return data?.draft ?? null;
}
