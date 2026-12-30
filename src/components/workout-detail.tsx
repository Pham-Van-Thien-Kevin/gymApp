// Server Component: toont één training met oefeningen, sets, cardio en
// trainersfeedback. Gedeeld door de historiek (member) en het trainerdashboard.
import type { ReactNode } from "react";
import { Badge, Card, Section } from "@/components/ui/layout";
import { DateTile } from "@/components/ui/date-tile";
import { cn } from "@/lib/cn";
import { TIME_ZONE, formatDate, formatLongDate, relativeDays, todayISO } from "@/lib/dates";
import { formatKg, formatNumber } from "@/lib/stats";
import { compareTopSets, summarizeSets } from "@/lib/history";
import type { PreviousPerformance, WorkoutDetail as Workout } from "@/lib/types";

type Props = {
  workout: Workout;
  /** Extra inhoud onder de feedback, bv. het formulier voor de trainer. */
  feedbackSlot?: ReactNode;
  feedbackTitle?: string;
  /** Trainer-weergave: eigen feedback kan verwijderd worden via deze Server Action. */
  deleteFeedbackAction?: (feedbackId: string) => Promise<void>;
  currentTrainerId?: string;
  /** Geplande sessie uit een verlopen blok (er is al een nieuwer blok begonnen). */
  expired?: boolean;
  /** Per oefening (exercise id) de vorige keer, om mee te vergelijken. */
  previous?: Record<string, PreviousPerformance>;
};

export function WorkoutDetail({
  workout,
  feedbackSlot,
  feedbackTitle = "Feedback van je trainer",
  deleteFeedbackAction,
  currentTrainerId,
  expired = false,
  previous = {},
}: Props) {
  const performed = workout.workout_exercises.filter((we) => we.performed);
  const totalSets = performed.reduce((sum, we) => sum + we.workout_sets.length, 0);
  const tonnage = performed.reduce(
    (sum, we) => sum + we.workout_sets.reduce((s, set) => s + (set.weight ?? 0) * (set.reps ?? 0), 0),
    0,
  );

  // created_at is het moment van opslaan. Enkel tonen als dat op de trainingsdag zelf was:
  // bij een import of een later ingevulde training zegt dat uur niets over je training.
  const created = new Date(workout.created_at);
  const savedAt =
    workout.status === "completed" && !workout.import_batch && todayISO(created) === workout.date
      ? created.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE })
      : null;

  return (
    <>
      {/* Wanneer: de datum groot, met alles wat we over het moment weten ernaast. */}
      <div className="mb-3 flex items-center gap-4 rounded-2xl bg-card p-4">
        <DateTile date={workout.date} large trained={workout.status === "completed"} />
        <div className="min-w-0">
          <p className="text-lg leading-snug font-bold first-letter:uppercase">{formatLongDate(workout.date)}</p>
          <p className="text-chalk/70">
            {relativeDays(workout.date)}
            {workout.duration_minutes ? ` · ${workout.duration_minutes} minuten` : ""}
          </p>
          {savedAt && <p className="text-sm text-chalk/60">Opgeslagen om {savedAt}</p>}
          {(workout.status === "planned" || workout.import_batch) && (
            <p className="mt-2 flex flex-wrap gap-1">
              {workout.status === "planned" && <Badge>{expired ? "Verlopen: je bent aan een nieuwer blok begonnen" : "Nog te doen"}</Badge>}
              {workout.import_batch && <Badge>Import · {workout.import_batch.sheet_tab}</Badge>}
            </p>
          )}
        </div>
      </div>

      <div className="mb-8 grid grid-cols-3 gap-3">
        <SmallStat label="Oefeningen" value={String(performed.length)} />
        <SmallStat label="Sets" value={String(totalSets)} />
        <SmallStat label="Volume" value={tonnage ? `${formatNumber(tonnage, 0)} kg` : "–"} />
      </div>

      {(workout.workout_feedback.length > 0 || feedbackSlot) && (
        <Section title={feedbackTitle}>
          <ul className="flex flex-col gap-3">
            {workout.workout_feedback.map((feedback) => (
              <li key={feedback.id} className="rounded-xl bg-card p-4">
                <p className="whitespace-pre-wrap">{feedback.message}</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-sm text-chalk/60">
                  <p>
                    {feedback.trainer?.full_name ?? "Trainer"} · {formatDate(feedback.created_at.slice(0, 10))}
                  </p>
                  {deleteFeedbackAction && feedback.trainer_id === currentTrainerId && (
                    // .bind() koppelt het feedback-id aan de Server Action, zonder verborgen veld.
                    <form action={deleteFeedbackAction.bind(null, feedback.id)}>
                      <button type="submit" className="min-h-11 px-2 underline underline-offset-4 hover:text-chalk">
                        Verwijderen
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {feedbackSlot}
        </Section>
      )}

      <Section title={workout.status === "planned" ? "Gepland" : "Wat er gedaan is"}>
        {workout.workout_exercises.length === 0 ? (
          <p className="text-chalk/60">Geen oefeningen in deze training.</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {workout.workout_exercises.map((we, index) => (
              <li key={we.id}>
                <Card>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold">
                      <span className="mr-2 text-chalk/60 tabular-nums">{index + 1}</span>
                      {we.exercise?.name ?? "Onbekende oefening"}
                      {we.optional && <span className="ml-2 text-sm font-normal text-chalk/60">optioneel</span>}
                    </h3>
                    {!we.performed && <Badge>{workout.status === "planned" ? "Nog te doen" : "Niet uitgevoerd"}</Badge>}
                  </div>
                  {/* In één regel wat je deed ("3 × 5 @ 100 kg"); de tabel toont elke set. */}
                  {we.performed && we.workout_sets.length > 0 && <p className="mt-1 text-xl font-bold tabular-nums">{summarizeSets(we.workout_sets)}</p>}
                  {(we.target_sets || we.target_reps || we.target_intensity) && (
                    <p className="mt-1 text-sm text-chalk/70">
                      Doel: {we.target_sets ?? "?"} × {we.target_reps ?? "?"}
                      {we.target_intensity ? ` · ${we.target_intensity}` : ""}
                      {we.actual_rpe !== null ? ` · echte RPE ${formatNumber(we.actual_rpe)}` : ""}
                    </p>
                  )}
                  {we.workout_sets.length > 0 && (
                    <table className="mt-3 w-full text-left tabular-nums">
                      <caption className="sr-only">Sets van {we.exercise?.name}</caption>
                      <thead className="text-sm text-chalk/60">
                        <tr>
                          <th scope="col" className="py-1 font-medium">Set</th>
                          <th scope="col" className="font-medium">Reps</th>
                          <th scope="col" className="font-medium">Gewicht</th>
                          <th scope="col" className="font-medium">RPE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {we.workout_sets.map((set) => (
                          <tr key={set.id} className={cn("border-t border-tint/10", set.id === heaviestSet(we.workout_sets) && "font-bold")}>
                            <th scope="row" className="py-2 font-medium">{set.set_number}</th>
                            <td>
                              {set.reps ?? "–"}
                              {set.reps_estimated && (
                                <abbr title="Geschat: de sheet gaf een bereik" className="ml-0.5 text-chalk/60 no-underline">
                                  *
                                </abbr>
                              )}
                            </td>
                            <td>
                              {formatKg(set.weight)}
                              {set.id === heaviestSet(we.workout_sets) && <span className="ml-2 text-xs font-medium text-chalk/70">zwaarst</span>}
                            </td>
                            <td>{set.rpe !== null ? formatNumber(set.rpe) : "–"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {we.performed && we.exercise && previous[we.exercise.id] && (
                    <PreviousLine previous={previous[we.exercise.id]} sets={we.workout_sets} />
                  )}
                  {we.notes && <p className="mt-3 text-sm whitespace-pre-wrap text-chalk/80">“{we.notes}”</p>}
                </Card>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {workout.cardio_entries.length > 0 && (
        <Section title="Cardio">
          <ul className="divide-y divide-tint/10 rounded-xl bg-card px-4">
            {workout.cardio_entries.map((entry) => (
              <li key={entry.id} className="flex justify-between py-2">
                <span>{entry.type}</span>
                <span className="tabular-nums text-chalk/70">{entry.duration_minutes ? `${entry.duration_minutes} min` : "–"}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {workout.notes && (
        <Section title="Notities">
          <p className="whitespace-pre-wrap text-chalk/80">{workout.notes}</p>
        </Section>
      )}
    </>
  );
}

/** De zwaarste set, maar enkel als er verschil is: bij 3 × 100 kg valt er niets aan te duiden. */
function heaviestSet(sets: { id: string; weight: number | null }[]) {
  const weights = sets.map((set) => set.weight ?? 0);
  const max = Math.max(...weights);
  if (max === 0 || weights.every((weight) => weight === max)) return null;
  return sets.find((set) => set.weight === max)?.id ?? null;
}

function SmallStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-3">
      <p className="text-xs text-chalk/60">{label}</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

/** "Vorige keer · 12 nov: 3 × 5 @ 140 kg   ▲ +2,5 kg": de zwaarste set vergeleken. */
function PreviousLine({ previous, sets }: { previous: PreviousPerformance; sets: { reps: number | null; weight: number | null }[] }) {
  const comparison = compareTopSets(sets, previous.sets);
  const symbol = comparison ? { up: "▲", down: "▼", same: "=" }[comparison.trend] : null;
  return (
    <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-lg bg-tint/5 px-3 py-2 text-sm">
      <span className="text-chalk/70">
        Vorige keer · {formatDate(previous.date)}: <span className="tabular-nums text-chalk">{summarizeSets(previous.sets)}</span>
      </span>
      {comparison && (
        // Symbool + tekst, nooit enkel kleur.
        <span className={comparison.trend === "up" ? "font-semibold text-primary" : "font-semibold text-chalk/80"}>
          <span aria-hidden="true">{symbol}</span> <span className="sr-only">Zwaarste set tegenover vorige keer: </span>
          {comparison.text}
        </span>
      )}
    </p>
  );
}
