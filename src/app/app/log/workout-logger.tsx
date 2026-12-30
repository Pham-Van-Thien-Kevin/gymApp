"use client";
// Client Component: dit is het meest interactieve scherm van de app. Sets
// toevoegen, afvinken en een concept bewaren gebeurt
// allemaal in de browser. Tijdens het loggen bewaart hij automatisch een concept;
// pas bij "Opslaan" wordt het een echte training. Hier zit de state; hoe één
// oefening eruitziet, staat in exercise-card.tsx.
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownIcon, ChevronDownIcon, TimerIcon, TimerOffIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { parseDecimal, parseInteger } from "@/lib/parse";
import type { Exercise, Feedback, LiftStats, PreviousPerformance, ProgramDay, WorkoutDetail } from "@/lib/types";
import { RpeTable } from "@/components/rpe-table";
import { clearDraft, fetchExerciseHistory, saveDraft, saveWorkout } from "./actions";
import { AddExercise } from "./add-exercise";
import { CoachNote } from "./coach-note";
import { isPrSet, repsFor, suggestionFor, toInput } from "./calculations";
import { ExerciseCard } from "./exercise-card";
import { FinishCard } from "./finish-card";
import { RestTimer, formatRest } from "./rest-timer";
import type { DraftExercise, DraftSet, WorkoutDraft } from "./types";

type Props = {
  memberId: string;
  today: string;
  programDay: ProgramDay | null;
  /** Geplande training uit je sheet die je nu afwerkt (in plaats van een schemadag). */
  planned?: WorkoutDetail | null;
  exercises: Exercise[];
  previous: Record<string, PreviousPerformance>;
  stats: Record<string, LiftStats>;
  /** Je automatisch bewaarde concept op de server (ander toestel, app gesloten, …). */
  serverDraft?: unknown;
  /** Heb je een trainer? Dan zegt de knop "naar coach sturen". */
  hasTrainer?: boolean;
  /** De laatste training waar je coach feedback op gaf, om bij de hand te houden. */
  lastFeedback?: { date: string; title: string | null; messages: Feedback[] } | null;
};

/** Is dit een bruikbaar concept met minstens één oefening of cardio? */
function asDraft(value: unknown): WorkoutDraft | null {
  const draft = value as WorkoutDraft | null;
  if (!draft || draft.version !== 1 || !Array.isArray(draft.exercises) || !Array.isArray(draft.cardio)) return null;
  return draft.exercises.length > 0 || draft.cardio.length > 0 ? draft : null;
}

/** Hoort een concept bij dezelfde sessie (zelfde geplande training of schemadag)? */
function sameSession(a: WorkoutDraft, b: WorkoutDraft) {
  return (a.plannedWorkoutId ?? null) === (b.plannedWorkoutId ?? null) && a.programDayId === b.programDayId;
}

/** 11:12 */
const formatTime = (ms: number) => new Date(ms).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });

/** Na een wijziging zoveel ms wachten voor we naar de server schrijven (niet bij elke toets). */
const AUTOSAVE_DELAY = 1500;

/** Zolang (ms) kan je een verwijderde oefening terugzetten. */
const UNDO_TIME = 8000;

/** Rusttijd en aan/uit onthouden we op dit toestel, niet in de database. */
const REST_KEY = "liftlog:rest-seconds";
const REST_OFF_KEY = "liftlog:rest-off";
const DEFAULT_REST = 120;
const currentTime = () => Date.now();

// Unieke sleutel voor nieuwe rijen. Buiten de component, want React-componenten
// moeten "puur" zijn tijdens het renderen; dit wordt enkel in klik-handlers aangeroepen.
const newKey = () => crypto.randomUUID();

const emptySet = (key: string): DraftSet => ({ key, reps: "", weight: "", rpe: "", done: false });

function initialDraft(props: Props): WorkoutDraft {
  return props.planned ? draftFromPlanned(props.planned, props) : draftFromProgramDay(props);
}

function draftFromProgramDay({ today, programDay }: Props): WorkoutDraft {
  return {
    version: 1,
    programDayId: programDay?.id ?? null,
    savedAt: 0,
    date: today,
    title: programDay?.name ?? "Vrije training",
    duration: "",
    notes: "",
    cardio: [],
    exercises: (programDay?.program_exercises ?? [])
      .filter((pe) => pe.exercise)
      .map((pe) => ({
        key: `pe-${pe.id}`,
        exerciseId: pe.exercise!.id,
        name: pe.exercise!.name,
        targetSets: pe.target_sets,
        targetReps: pe.target_reps,
        targetIntensity: pe.target_rpe ? `RPE ${pe.target_rpe}` : null,
        optional: pe.optional,
        barbell: pe.exercise!.equipment === "Barbell",
        notes: pe.notes ?? "",
        sets: Array.from({ length: pe.target_sets ?? 1 }, (_, i) => emptySet(`pe-${pe.id}-${i}`)),
      })),
  };
}

/**
 * Een geplande training uit je sheet als startpunt. De datum wordt vandaag (dan
 * train je ze); wat al ingevuld was, blijft staan. Zonder sets krijg je zoveel
 * lege sets als het doel aangeeft.
 */
function draftFromPlanned(planned: WorkoutDetail, { today, exercises }: Props): WorkoutDraft {
  const str = (value: number | null) => (value === null ? "" : toInput(value));
  return {
    version: 1,
    programDayId: null,
    plannedWorkoutId: planned.id,
    savedAt: 0,
    date: today,
    title: planned.title ?? "Training",
    duration: "",
    notes: planned.notes ?? "",
    cardio: planned.cardio_entries.map((c) => ({ key: `pc-${c.id}`, type: c.type, minutes: str(c.duration_minutes) })),
    exercises: planned.workout_exercises
      .filter((we) => we.exercise)
      .map((we) => ({
        key: `pw-${we.id}`,
        exerciseId: we.exercise!.id,
        name: we.exercise!.name,
        targetSets: we.target_sets,
        targetReps: we.target_reps,
        targetIntensity: we.target_intensity,
        optional: we.optional,
        barbell: exercises.some((e) => e.id === we.exercise!.id && e.equipment === "Barbell"),
        notes: we.notes ?? "",
        sets: we.workout_sets.length
          ? we.workout_sets.map((s) => ({ key: `pw-${s.id}`, reps: str(s.reps), weight: str(s.weight), rpe: str(s.rpe), done: false }))
          : Array.from({ length: we.target_sets ?? 1 }, (_, i) => emptySet(`pw-${we.id}-${i}`)),
      })),
  };
}

// --- Concept in localStorage -------------------------------------------------
// localStorage bestaat niet op de server. useSyncExternalStore leest het veilig:
// op de server (en tijdens hydratatie) krijgen we null, in de browser de echte waarde.
function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}
function readStorage(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // privévenster of geblokkeerde opslag
  }
}
function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    // Het "storage"-event vuurt normaal enkel in ándere tabbladen; we sturen het
    // zelf ook, zodat useSyncExternalStore in dit tabblad de wijziging ziet.
    window.dispatchEvent(new StorageEvent("storage", { key }));
  } catch {
    // Geen opslag beschikbaar: dan maar zonder concept.
  }
}

export function WorkoutLogger(props: Props) {
  const router = useRouter();
  const storageKey = `liftlog:draft:${props.memberId}`;
  const savedDraftJson = useSyncExternalStore(subscribeToStorage, () => readStorage(storageKey), () => null);

  const [draftState, setDraft] = useState<WorkoutDraft>(() => initialDraft(props));
  const [dirty, setDirty] = useState(false);
  const [library, setLibrary] = useState(props.exercises);
  const [previous, setPrevious] = useState(props.previous);
  const [stats, setStats] = useState(props.stats);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  // Automatisch opslaan op de server: wanneer het laatst lukte (of mislukte),
  // en of er nog een wijziging wacht om opgeslagen te worden.
  const [autosave, setAutosave] = useState<{ at: number; ok: boolean } | null>(null);
  const [autosavePending, setAutosavePending] = useState(false);
  const undoToast = useRef<string | null>(null);
  const [serverDraftDismissed, setServerDraftDismissed] = useState(false);
  const restSeconds = Number(useSyncExternalStore(subscribeToStorage, () => readStorage(REST_KEY), () => null)) || DEFAULT_REST;
  const restOff = useSyncExternalStore(subscribeToStorage, () => readStorage(REST_OFF_KEY), () => null) !== null;
  /** Wanneer de rust begon (ms), of null als er geen timer loopt. */
  const [restStart, setRestStart] = useState<number | null>(null);
  // Gewichten van de coach per oefening (uit de geplande sessie). Niet in het
  // concept: zo gelden ze ook voor een concept dat je al begon vóór de coach ze zette.
  const coachWeights: Record<string, number> = {};
  for (const we of props.planned?.workout_exercises ?? []) {
    if (we.exercise && we.coach_weight !== null) coachWeights[we.exercise.id] = we.coach_weight;
  }

  // Notities van de coach, per oefeningkaart. Ook deze komen uit het schema en niet uit
  // het concept: zo blijven ze staan als je zelf iets bijschrijft of later verdergaat.
  const coachNotes: Record<string, string> = {};
  for (const exercise of initialDraft(props).exercises) coachNotes[exercise.key] = exercise.notes;

  // Een niet-opgeslagen training om verder te loggen: de nieuwste van dit toestel
  // (localStorage) en de server.
  let restorable: WorkoutDraft | null = null;
  if (!dirty) {
    let local: WorkoutDraft | null = null;
    try {
      local = savedDraftJson ? asDraft(JSON.parse(savedDraftJson)) : null;
    } catch {
      local = null;
    }
    const remote = serverDraftDismissed ? null : asDraft(props.serverDraft);
    restorable = [local, remote].filter((d): d is WorkoutDraft => d !== null).sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;
  }
  // Is het dezelfde sessie die je nu opent? Dan staat ze er meteen terug, zonder
  // te vragen: je sloot de app en gaat verder waar je was. Een andere sessie
  // vragen we eerst (zie de melding "Niet-opgeslagen training gevonden").
  const restored = restorable && sameSession(restorable, draftState) ? restorable : null;
  const draft = restored ?? draftState;

  // Elke wijziging gaat via update(): zo weten we dat de gebruiker begonnen is.
  // De eerste wijziging bouwt verder op wat je ziet (ook een hersteld concept).
  function update(change: (current: WorkoutDraft) => WorkoutDraft) {
    setDraft((current) => change(dirty ? current : draft));
    setDirty(true);
    setAutosavePending(true);
  }
  function updateExercise(key: string, change: (exercise: DraftExercise) => DraftExercise) {
    update((d) => ({ ...d, exercises: d.exercises.map((e) => (e.key === key ? change(e) : e)) }));
  }
  function updateSet(exerciseKey: string, setKey: string, change: Partial<DraftSet>) {
    updateExercise(exerciseKey, (e) => ({ ...e, sets: e.sets.map((s) => (s.key === setKey ? { ...s, ...change } : s)) }));
  }

  // Concept bewaren zodra er iets veranderd is (niet bij het openen van de pagina,
  // anders zou een ouder concept meteen overschreven worden).
  useEffect(() => {
    if (dirty) writeStorage(storageKey, JSON.stringify({ ...draft, savedAt: Date.now() }));
  }, [dirty, draft, storageKey]);

  // Ook op de server bewaren, een moment nadat je stopt met typen of tikken. Zo
  // ben je niets kwijt als je van toestel wisselt, de app sluit of je batterij leeg is.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(async () => {
      const result = await saveDraft({ ...draft, savedAt: Date.now() });
      setAutosave({ at: Date.now(), ok: result.ok });
      setAutosavePending(false);
    }, AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [dirty, draft]);

  // Sluit je de app of wissel je van app binnen die anderhalve seconde? Dan
  // meteen naar de server, zodat je ook op een ander toestel verder kan.
  useEffect(() => {
    if (!dirty) return;
    function flush() {
      if (document.visibilityState === "hidden") void saveDraft({ ...draft, savedAt: Date.now() });
    }
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [dirty, draft]);

  /** Concept weggooien: op dit toestel én op de server. */
  function discardDraft() {
    writeStorage(storageKey, null);
    setServerDraftDismissed(true);
    void clearDraft();
  }

  // Alles afgevinkt? Dan bieden we aan om de training naar je coach te sturen.
  // Optionele oefeningen tellen niet mee.
  const required = draft.exercises.filter((e) => !e.optional && e.sets.length > 0);
  const allDone = required.length > 0 && required.every((e) => e.sets.every((s) => s.done));
  // Voortgang en cijfers voor de balk bovenaan en de afronding.
  const allSets = draft.exercises.flatMap((exercise) => exercise.sets.map((set) => ({ exercise, set })));
  const doneSets = allSets.filter(({ set }) => set.done);
  const volume = doneSets.reduce((sum, { set }) => sum + (parseDecimal(set.weight) ?? 0) * (parseInteger(set.reps) ?? 0), 0);
  const records = draft.exercises.filter((e) => e.sets.some((set) => isPrSet(set, e, stats[e.exerciseId]?.best ?? null))).length;
  const saveLabel = props.hasTrainer ? "Opslaan en naar coach sturen" : "Training opslaan";

  function toggleDone(exercise: DraftExercise, set: DraftSet) {
    if (set.done) {
      updateSet(exercise.key, set.key, { done: false });
      setRestStart(null);
      return;
    }
    // Na de allerlaatste set hoef je niet meer te rusten.
    setRestStart(restOff || doneSets.length + 1 >= allSets.length ? null : currentTime());
    // Typte je niets, dan bevestig je met de tik de grijze getallen die in de velden staan.
    const last = previous[exercise.exerciseId];
    const weight = suggestionFor(exercise, exercise.sets.indexOf(set), last, coachWeights)?.weight;
    updateSet(exercise.key, set.key, {
      done: true,
      reps: repsFor(exercise, set, last),
      weight: set.weight || (weight !== undefined ? toInput(weight) : ""),
    });
  }

  /** Oefening weghalen, met enkele seconden de kans om ze terug te zetten. */
  function removeExercise(exercise: DraftExercise, index: number) {
    update((d) => ({ ...d, exercises: d.exercises.filter((e) => e.key !== exercise.key) }));
    if (undoToast.current) toast.close(undoToast.current);
    const id = toast.add({
      title: `${exercise.name} verwijderd`,
      timeout: UNDO_TIME,
      actionProps: {
        children: "Ongedaan maken",
        onClick() {
          // `exercise` is het object van vóór het verwijderen, dus alle ingevulde sets
          // komen mee terug. We gebruiken setDraft met `current` en niet update():
          // zo blijft bewaard wat je intussen nog bij andere oefeningen invulde.
          setDraft((current) =>
            current.exercises.some((e) => e.key === exercise.key)
              ? current
              : { ...current, exercises: current.exercises.toSpliced(index, 0, exercise) },
          );
          setAutosavePending(true);
          toast.close(id);
        },
      },
    });
    undoToast.current = id;
  }

  // Verlaat je de logger, dan valt er niets meer terug te zetten: melding weg.
  useEffect(
    () => () => {
      if (undoToast.current) toast.close(undoToast.current);
    },
    [],
  );

  async function addExercise(exercise: Exercise) {
    const key = newKey();
    update((d) => ({
      ...d,
      exercises: [
        ...d.exercises,
        {
          key,
          exerciseId: exercise.id,
          name: exercise.name,
          targetSets: null,
          targetReps: null,
          targetIntensity: null,
          optional: false,
          barbell: exercise.equipment === "Barbell",
          notes: "",
          sets: [emptySet(`${key}-0`)],
        },
      ],
    }));
    if (!previous[exercise.id] && !stats[exercise.id]) {
      const result = await fetchExerciseHistory(exercise.id);
      if (result.previous) setPrevious((current) => ({ ...current, [exercise.id]: result.previous! }));
      if (result.stats) setStats((current) => ({ ...current, [exercise.id]: result.stats! }));
    }
  }

  function save() {
    setError(null);
    startSaving(async () => {
      // Lege reps uit het doel invullen voor elke set waar je kg of RPE invulde of die je afvinkte.
      // Reps die je zelf aanpaste (bv. 5 in plaats van 8) blijven staan.
      const withReps: WorkoutDraft = {
        ...draft,
        exercises: draft.exercises.map((e) => ({
          ...e,
          sets: e.sets.map((s) => (s.done || s.weight.trim() || s.rpe.trim() ? { ...s, reps: repsFor(e, s, previous[e.exerciseId]) } : s)),
        })),
      };
      const result = await saveWorkout(withReps);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      writeStorage(storageKey, null);
      router.push(`/app/history/${result.workoutId}?saved=1`);
    });
  }

  return (
    <div>
      {/* Altijd zichtbaar bovenaan (onder de kop): zo zie je dat je niets kwijt bent.
          aria-live: een schermlezer hoort het als het automatisch opslaan lukt of mislukt. */}
      <div className="sticky top-14 z-20 -mx-4 -mt-6 mb-1 flex min-h-10 items-center justify-between gap-3 bg-ink/85 px-4 text-sm backdrop-blur-lg">
        <p aria-live="polite" className={cn("min-w-0 flex-1", autosave && !autosave.ok ? "text-chalk" : "text-chalk/70")}>
          {autosavePending ? (
            "Opslaan…"
          ) : autosave ? (
            autosave.ok ? (
              <>
                <span aria-hidden="true">✓ </span>Opgeslagen om {formatTime(autosave.at)}
              </>
            ) : (
              "Enkel op dit toestel opgeslagen. We proberen opnieuw bij je volgende wijziging."
            )
          ) : restored ? (
            <>
              <span aria-hidden="true">✓ </span>Hersteld van {formatTime(restored.savedAt)}
            </>
          ) : (
            "Wordt automatisch opgeslagen"
          )}
        </p>
        {restored && (
          <button type="button" onClick={discardDraft} className="min-h-11 shrink-0 text-chalk/70 underline underline-offset-4 hover:text-chalk">
            Opnieuw beginnen
          </button>
        )}
        {allDone ? (
          <a href="#afronden" className="inline-flex min-h-11 shrink-0 items-center gap-1 font-semibold text-primary">
            Afronden
            <ArrowDownIcon aria-hidden="true" className="size-4" />
          </a>
        ) : (
          allSets.length > 0 && (
            <span className="shrink-0 font-semibold tabular-nums">
              {doneSets.length} / {allSets.length} sets
            </span>
          )
        )}
        {/* Voortgang als lijn onder de balk: versiering, de cijfers staan ernaast. */}
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-tint/15">
          <span
            className="block h-full bg-linear-to-r from-primary to-glow transition-[width] duration-500"
            style={{ width: `${allSets.length ? (doneSets.length / allSets.length) * 100 : 0}%` }}
          />
        </span>
      </div>

      {restorable && !restored && (
        <div role="status" className="mb-3 rounded-xl bg-card p-4">
          <p className="font-semibold">Niet-opgeslagen training gevonden</p>
          <p className="mt-1 text-sm text-chalk/70">
            {restorable.title} · {formatDate(restorable.date)} · {restorable.exercises.length} oefeningen
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => update(() => restorable!)}>
              Verder loggen
            </Button>
            <Button size="sm" variant="ghost" onClick={discardDraft}>
              Verwijderen
            </Button>
          </div>
        </div>
      )}

      {/* Datum en titel kloppen bijna altijd al: één regel, die je opent om ze aan te passen. */}
      <details className="group mb-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
          <h1 className="min-w-0 truncate text-xl font-bold tracking-tight">{draft.title || "Training"}</h1>
          <span className="shrink-0 text-sm text-chalk/60">{draft.date ? formatDate(draft.date) : "kies een datum"}</span>
          <ChevronDownIcon aria-hidden="true" className="ml-auto size-5 shrink-0 text-chalk/60 group-open:rotate-180" />
          <span className="sr-only">Titel en datum aanpassen</span>
        </summary>
        <div className="grid gap-4 pt-2 pb-3 sm:grid-cols-3">
          <div>
            <label htmlFor="workout-date" className="label">
              Datum
            </label>
            <input
              id="workout-date"
              type="date"
              className="field"
              value={draft.date}
              max={props.today}
              onChange={(event) => update((d) => ({ ...d, date: event.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="workout-title" className="label">
              Titel
            </label>
            <input
              id="workout-title"
              className="field"
              value={draft.title}
              maxLength={120}
              onChange={(event) => update((d) => ({ ...d, title: event.target.value }))}
            />
          </div>
          {props.planned && (
            <p className="text-sm text-chalk/60 sm:col-span-3">
              Gepland voor {formatDate(props.planned.date, { weekday: "long", day: "numeric", month: "long" })}. Bij opslaan wordt deze geplande
              sessie een afgewerkte training.
            </p>
          )}
        </div>
      </details>

      {props.lastFeedback && (
        <div className="mb-3">
          <CoachNote title={`Feedback op ${props.lastFeedback.title ?? "je training"} (${formatDate(props.lastFeedback.date)})`}>
            {props.lastFeedback.messages.map((feedback) => (
              <p key={feedback.id}>{feedback.message}</p>
            ))}
          </CoachNote>
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {draft.exercises.map((exercise, index) => (
          <ExerciseCard
            key={exercise.key}
            index={index}
            exercise={exercise}
            previous={previous[exercise.exerciseId]}
            stats={stats[exercise.exerciseId]}
            suggestions={exercise.sets.map((_, i) => suggestionFor(exercise, i, previous[exercise.exerciseId], coachWeights))}
            coachNote={coachNotes[exercise.key] ?? ""}
            onChange={(change) => updateExercise(exercise.key, change)}
            onChangeSet={(setKey, change) => updateSet(exercise.key, setKey, change)}
            onToggleDone={(set) => toggleDone(exercise, set)}
            onAddSet={() => updateExercise(exercise.key, (e) => ({ ...e, sets: [...e.sets, emptySet(newKey())] }))}
            onRemove={() => removeExercise(exercise, index)}
          />
        ))}
      </ol>

      <AddExercise library={library} onAdd={addExercise} onCreated={(exercise) => setLibrary((l) => [...l, exercise])} />

      <div className="mt-6 flex flex-col gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="self-start px-0"
          aria-pressed={!restOff}
          onClick={() => {
            writeStorage(REST_OFF_KEY, restOff ? null : "1");
            setRestStart(null);
          }}
        >
          {restOff ? <TimerOffIcon aria-hidden="true" /> : <TimerIcon aria-hidden="true" />}
          Rusttimer {restOff ? "uit" : `aan (${formatRest(restSeconds)})`}
        </Button>
        <RpeTable />
        <Link href="/app/rpe" className="inline-flex min-h-11 items-center self-start text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
          Open de RPE-calculator
        </Link>
      </div>

      <section className="mt-10" aria-labelledby="cardio-title">
        <h2 id="cardio-title" className="mb-3 text-lg font-semibold">
          Cardio <span className="font-normal text-chalk/60">(optioneel)</span>
        </h2>
        <datalist id="cardio-types">
          {["Loopband (wandelen)", "Loopband (lopen)", "Fiets", "Airbike", "Stairmaster", "Roeien"].map((type) => (
            <option key={type} value={type} />
          ))}
        </datalist>
        <ul className="flex flex-col gap-2">
          {draft.cardio.map((entry, index) => (
            <li key={entry.key} className="flex gap-2">
              <input
                aria-label={`Cardio ${index + 1} soort`}
                list="cardio-types"
                className="field flex-1"
                placeholder="Soort"
                value={entry.type}
                onChange={(event) =>
                  update((d) => ({ ...d, cardio: d.cardio.map((c) => (c.key === entry.key ? { ...c, type: event.target.value } : c)) }))
                }
              />
              <input
                aria-label={`Cardio ${index + 1} duur in minuten`}
                inputMode="numeric"
                className="field w-24 text-center"
                placeholder="min"
                value={entry.minutes}
                onChange={(event) =>
                  update((d) => ({ ...d, cardio: d.cardio.map((c) => (c.key === entry.key ? { ...c, minutes: event.target.value } : c)) }))
                }
              />
              <button
                type="button"
                aria-label={`Cardio ${index + 1} verwijderen`}
                onClick={() => update((d) => ({ ...d, cardio: d.cardio.filter((c) => c.key !== entry.key) }))}
                className="flex size-12 shrink-0 items-center justify-center rounded-lg text-chalk/60 hover:bg-tint/10 hover:text-chalk"
              >
                <XIcon aria-hidden="true" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => update((d) => ({ ...d, cardio: [...d.cardio, { key: newKey(), type: "", minutes: "" }] }))}
        >
          + Cardio
        </Button>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3" aria-label="Afronden">
        <div>
          <label htmlFor="workout-duration" className="label">
            Duur (min)
          </label>
          <input
            id="workout-duration"
            inputMode="numeric"
            className="field"
            value={draft.duration}
            onChange={(event) => update((d) => ({ ...d, duration: event.target.value }))}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="workout-notes" className="label">
            Notities
          </label>
          <textarea
            id="workout-notes"
            rows={2}
            className="field"
            value={draft.notes}
            onChange={(event) => update((d) => ({ ...d, notes: event.target.value }))}
          />
        </div>
      </section>

      <div id="afronden" className="mt-8 flex scroll-mt-28 flex-col gap-3">
        <FormMessage state={error ? { error } : null} />
        {allDone ? (
          <FinishCard sets={doneSets.length} volume={volume} records={records} hasTrainer={props.hasTrainer}>
            {/* Omgekeerde kleuren: op het verloop zou de gewone hoofdknop wegvallen. */}
            <Button size="lg" onClick={save} disabled={isSaving} className="w-full bg-on-primary text-primary hover:bg-on-primary/85">
              {isSaving ? "Opslaan…" : saveLabel}
            </Button>
          </FinishCard>
        ) : (
          <Button size="lg" onClick={save} disabled={isSaving}>
            {isSaving ? "Opslaan…" : saveLabel}
          </Button>
        )}
      </div>

      {restStart !== null && (
        <>
          {/* Ruimte onderaan, zodat de timer nooit over de opslaanknop blijft hangen. */}
          <div aria-hidden="true" className="h-20" />
          <RestTimer
            key={restStart}
            startedAt={restStart}
            seconds={restSeconds}
            onAdjust={(change) => writeStorage(REST_KEY, String(Math.min(600, Math.max(30, restSeconds + change))))}
            onClose={() => setRestStart(null)}
          />
        </>
      )}
    </div>
  );
}
