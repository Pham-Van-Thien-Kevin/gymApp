"use client";
// Client Component: één oefening in de logger. De sets zelf zitten in de state van
// WorkoutLogger; deze kaart toont ze en meldt wijzigingen via de on…-functies.
// Zelf onthoudt ze enkel wat over het uitzicht gaat: open of dicht, notitie zichtbaar.
import { useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, EllipsisVerticalIcon, MinusIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { parseDecimal, parseInteger } from "@/lib/parse";
import { formatTarget } from "@/lib/program";
import { targetRpeFrom } from "@/lib/rpe";
import { formatNumber } from "@/lib/stats";
import type { LiftStats, PreviousPerformance } from "@/lib/types";
import { isPrSet, lowerBound, ownNote, previousSet, repsFor, setE1rm, targetFor, withCoachNote } from "./calculations";
import { describePrevious, ExerciseStats } from "./exercise-stats";
import { CoachNote } from "./coach-note";
import { PlatesLine, PrLine, SuggestionLine, TargetPicker, type Suggestion } from "./lift-insights";
import type { DraftExercise, DraftSet } from "./types";

type Props = {
  index: number;
  exercise: DraftExercise;
  previous: PreviousPerformance | undefined;
  stats: LiftStats | undefined;
  /** Het gewicht per set (zelfde volgorde als exercise.sets). */
  suggestions: (Suggestion | null)[];
  /** Wat je coach bij deze oefening schreef, bv. over je vorm. */
  coachNote: string;
  onChange: (change: (exercise: DraftExercise) => DraftExercise) => void;
  onChangeSet: (setKey: string, change: Partial<DraftSet>) => void;
  onToggleDone: (set: DraftSet) => void;
  onAddSet: () => void;
  onRemove: () => void;
};

/** Zoveel tekens bewaart de database per oefening (zie actions.ts). */
const MAX_NOTE = 500;

export function ExerciseCard({ index, exercise, previous, stats, suggestions, coachNote, onChange, onChangeSet, onToggleDone, onAddSet, onRemove }: Props) {
  const { name, sets } = exercise;
  const allDone = sets.length > 0 && sets.every((set) => set.done);
  // Alles klaar → vanzelf dicht. Open je de kaart zelf weer, dan blijft ze open tot
  // je opnieuw een set afvinkt of ze zelf sluit.
  const [reopened, setReopened] = useState(false);
  const open = !allDone || reopened;
  const [noteOpen, setNoteOpen] = useState(false);
  const noteRef = useRef<HTMLInputElement>(null);
  const editNote = useRef(false);

  // Klapt de kaart dicht, dan verdwijnt het vinkje waar de focus op stond. Zet de
  // focus op de regel die overblijft, zodat je met het toetsenbord verder kan.
  const summaryRef = useRef<HTMLButtonElement>(null);
  const hadFocus = useRef(false);
  useEffect(() => {
    if (!open && hadFocus.current) summaryRef.current?.focus({ preventScroll: true });
    hadFocus.current = false;
  }, [open]);

  const best = stats?.best ?? null;
  const isPr = (set: DraftSet) => isPrSet(set, exercise, best);
  // De set die nu aan de beurt is: zijn vakje krijgt de hoofdkleur.
  const nextIndex = sets.findIndex((set) => !set.done);
  const nextKey = sets[nextIndex]?.key;
  const suggestion = suggestions[nextIndex] ?? null;
  const target = targetFor(exercise, previousSet(previous, Math.max(0, nextIndex)));
  const note = ownNote(exercise.notes, coachNote);
  const prE1rm = Math.max(0, ...sets.filter(isPr).map((set) => setE1rm(set, exercise) ?? 0));
  const prLine = prE1rm > 0 && best !== null && <PrLine e1rm={prE1rm} previousBest={best} />;

  const number = <span className="mr-2 text-chalk/60 tabular-nums">{index + 1}</span>;

  if (!open) {
    return (
      <li className="animate-rise rounded-2xl bg-card">
        <h2>
          <button
            ref={summaryRef}
            type="button"
            aria-expanded={false}
            onClick={() => setReopened(true)}
            className="flex min-h-13 w-full items-center gap-3 rounded-2xl px-4 text-left hover:bg-card-hover"
          >
            <span className="min-w-0 flex-1 truncate font-bold">
              {number}
              {name}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-sm text-chalk/70 tabular-nums">
              <CheckIcon aria-hidden="true" className="size-4" />
              {sets.length} {sets.length === 1 ? "set" : "sets"} klaar
            </span>
            <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-chalk/60" />
          </button>
        </h2>
        {prLine && <div className="px-4 pb-3">{prLine}</div>}
      </li>
    );
  }

  // Schijven tonen voor de set die je nu gaat laden, of anders het gewicht dat we aanraden.
  const nextSetWeight = parseDecimal(sets.find((set) => !set.done && set.weight.trim())?.weight ?? "");
  const plateWeight = nextSetWeight ?? suggestion?.weight ?? null;
  const hasTarget = !exercise.customTarget && (exercise.targetSets || exercise.targetReps || exercise.targetIntensity);

  return (
    <li className="rounded-2xl bg-card pb-2">
      <div className="flex items-start gap-1 pt-1.5 pr-1.5 pl-4">
        <div className="min-w-0 flex-1 py-1.5">
          <h2 className="text-lg leading-tight font-bold break-words">
            {number}
            {name}
            {exercise.optional && <span className="ml-2 text-sm font-normal text-chalk/60">optioneel</span>}
          </h2>
          {hasTarget && (
            <p className="text-sm">
              <span className="text-chalk/60">Doel </span>
              <span className="font-semibold tabular-nums">
                {formatTarget({
                  target_sets: exercise.targetSets,
                  target_reps: exercise.targetReps,
                  target_rpe: exercise.targetIntensity?.replace(/^RPE\s*/i, "") ?? null,
                })}
              </span>
            </p>
          )}
        </div>
        {allDone && (
          <Button variant="ghost" size="icon" aria-expanded aria-label={`${name} dichtklappen`} onClick={() => setReopened(false)}>
            <ChevronDownIcon aria-hidden="true" className="rotate-180" />
          </Button>
        )}
        <ExerciseStats
          name={name}
          sets={sets.map((set) => ({
            reps: parseInteger(repsFor(exercise, set, previous)),
            weight: parseDecimal(set.weight),
            e1rm: set.done ? setE1rm(set, exercise) : null,
            done: set.done,
          }))}
          previous={previous}
          stats={stats}
        />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Meer voor ${name}`} />}>
            <EllipsisVerticalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-64"
            // Normaal gaat de focus na het sluiten terug naar de menuknop. Koos je
            // "Notitie", dan naar het notitieveld, zodat je meteen kan typen.
            finalFocus={() => {
              const target = editNote.current ? noteRef.current : null;
              editNote.current = false;
              return target ?? true;
            }}
          >
            <DropdownMenuItem
              className="min-h-11 gap-3 px-3 text-base"
              onClick={() => {
                editNote.current = true;
                setNoteOpen(true);
              }}
            >
              <PencilIcon aria-hidden="true" />
              {note ? "Notitie aanpassen" : "Notitie toevoegen"}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11 gap-3 px-3 text-base"
              disabled={sets.length === 0}
              onClick={() => onChange((e) => ({ ...e, sets: e.sets.slice(0, -1) }))}
            >
              <MinusIcon aria-hidden="true" />
              Laatste set verwijderen
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" className="min-h-11 gap-3 px-3 text-base" onClick={onRemove}>
              <Trash2Icon aria-hidden="true" />
              Oefening verwijderen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-col gap-1 px-4 pb-1">
        {coachNote && <CoachNote>{coachNote}</CoachNote>}
        {/* Vrije oefening (geen doel uit het schema): zelf reps @ RPE kiezen; ze staan op die van vorige keer. */}
        {(!exercise.targetIntensity || exercise.customTarget) && previous && (
          <TargetPicker
            exerciseName={name}
            reps={Number(lowerBound(target.reps))}
            rpe={targetRpeFrom(target.rpe) ?? 8}
            onChange={(reps, rpe) =>
              onChange((e) => ({ ...e, customTarget: true, targetReps: String(reps), targetIntensity: `RPE ${String(rpe).replace(".", ",")}` }))
            }
          />
        )}
        {suggestion && <SuggestionLine suggestion={suggestion} />}
        {/* Past het niet op één regel, dan staat alles voluit bij de stats. */}
        <p className="truncate text-sm text-chalk/60">
          {previous ? (
            <>
              Vorige keer ({formatDate(previous.date)}): <span className="text-chalk/90 tabular-nums">{describePrevious(previous)}</span>
            </>
          ) : (
            "Nog geen vorige prestatie"
          )}
        </p>
        {noteOpen ? (
          <input
            ref={noteRef}
            aria-label={`Notitie bij ${name}`}
            className="field min-h-11 text-sm"
            placeholder="Notitie"
            value={note}
            maxLength={Math.max(0, MAX_NOTE - coachNote.length - 1)}
            onChange={(event) => onChange((e) => ({ ...e, notes: withCoachNote(event.target.value, coachNote) }))}
          />
        ) : (
          note && <p className="text-sm text-chalk/80">“{note}”</p>
        )}
      </div>

      <table className="w-full text-left">
        <caption className="sr-only">Sets van {name}</caption>
        <thead className="text-xs text-chalk/60">
          <tr>
            <th scope="col" className="w-12 py-1 pl-4 font-medium">Set</th>
            <th scope="col" className="w-16 px-1 text-center font-medium">Reps</th>
            <th scope="col" className="px-1 text-center font-medium">Kg</th>
            <th scope="col" className="px-1 text-center font-medium">RPE</th>
            <th scope="col" className="w-17 pr-4 text-right font-medium">Klaar</th>
          </tr>
        </thead>
        <tbody>
          {sets.map((set, setIndex) => (
            <tr key={set.key} className={cn(set.done && "bg-tint/5")}>
              <th scope="row" className="py-1 pl-4 font-semibold tabular-nums">
                {setIndex + 1}
                {isPr(set) && (
                  <span className="animate-pop ml-1 inline-block rounded bg-primary px-1 text-[10px] font-bold text-on-primary" title="Persoonlijk record">
                    PR
                  </span>
                )}
              </th>
              {/* Reps staan op je doel (bij "8-10" de ondergrens). Haalde je ze niet, typ dan wat je wel deed. */}
              <td className="px-1 py-1">
                <input
                  aria-label={`${name} set ${setIndex + 1} reps`}
                  inputMode="numeric"
                  className="field min-h-11 px-2 text-center tabular-nums"
                  placeholder={repsFor(exercise, { ...set, reps: "" }, previous) || "–"}
                  value={set.reps}
                  onChange={(event) => onChangeSet(set.key, { reps: event.target.value })}
                />
              </td>
              <td className="px-1 py-1">
                <input
                  aria-label={`${name} set ${setIndex + 1} gewicht in kg`}
                  inputMode="decimal"
                  className="field min-h-11 px-2 text-center tabular-nums"
                  placeholder={formatNumber(suggestions[setIndex]?.weight, 2)}
                  value={set.weight}
                  onChange={(event) => onChangeSet(set.key, { weight: event.target.value })}
                />
              </td>
              <td className="px-1 py-1">
                <input
                  aria-label={`${name} set ${setIndex + 1} RPE`}
                  inputMode="decimal"
                  className="field min-h-11 px-2 text-center tabular-nums"
                  placeholder={exercise.targetIntensity?.match(/\d+([.,]\d+)?/)?.[0] ?? "–"}
                  value={set.rpe}
                  onChange={(event) => onChangeSet(set.key, { rpe: event.target.value })}
                />
              </td>
              <td className="py-1 pr-4 text-right">
                {/* Leeg vakje = nog te doen, gevuld met een vinkje = gedaan. */}
                <button
                  type="button"
                  aria-pressed={set.done}
                  aria-label={`${name} set ${setIndex + 1} gedaan`}
                  onClick={() => {
                    hadFocus.current = true;
                    setReopened(false);
                    onToggleDone(set);
                  }}
                  className={cn(
                    "inline-flex size-11 items-center justify-center rounded-lg border-2 align-middle",
                    set.done ? "animate-pop border-primary bg-primary text-on-primary" : set.key === nextKey ? "border-primary bg-primary/15" : "border-tint/50 hover:border-chalk",
                  )}
                >
                  {set.done && <CheckIcon aria-hidden="true" className="size-6" strokeWidth={3} />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex items-center gap-2 pr-4 pl-2">
        <Button size="sm" variant="ghost" className="px-2" onClick={onAddSet} aria-label={`Set toevoegen aan ${name}`}>
          <PlusIcon aria-hidden="true" />
          Set
        </Button>
        {exercise.barbell && plateWeight && <PlatesLine weight={plateWeight} />}
      </div>
      {prLine && <div className="px-4 pb-1">{prLine}</div>}
    </li>
  );
}
