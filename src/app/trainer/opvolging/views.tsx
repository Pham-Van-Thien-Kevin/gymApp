// Server Components: de drie weergaven van de opvolgpagina. Ze krijgen alle data van
// page.tsx en tonen ze enkel; rekenen gebeurt in lib/followup.ts.
import Link from "next/link";
import { CheckIcon } from "lucide-react";
import { formatWeekRange } from "@/lib/blocks";
import { cn } from "@/lib/cn";
import { formatDate, relativeDays, weekdayIndex } from "@/lib/dates";
import { daysOfWeek, isSchemaDay, weekPhase, weekScore, type Period, type SchemaInfo } from "@/lib/followup";
import { summarizeSets } from "@/lib/history";
import type { Checkin, ProgramDay, WorkoutDetail, WorkoutListItem } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { Badge, Card } from "@/components/ui/layout";
import { RatingBadge } from "@/components/rating";

export type ClientData = {
  id: string;
  name: string;
  lastWorkout: string | null;
  sessions: WorkoutListItem[];
  details: WorkoutDetail[];
  checkins: Checkin[];
  periods: Period[];
  hasBlocks: boolean;
  schema: SchemaInfo;
  schemaDays: ProgramDay[];
};

/** Bouwt de link naar een dag of week van een cliënt, op de pagina waar je nu bent. */
export type LinkTo = (client: string, view: "dag" | "week", date: string) => string;
type ViewProps = { clients: ClientData[]; today: string; linkTo: LinkTo; /** Naam van de cliënt tonen? */ named: boolean };

const workoutHref = (client: string, workout: string) => `/trainer/clients/${client}/workouts/${workout}`;

function ClientName({ client }: { client: ClientData }) {
  return (
    <Link href={`/trainer/clients/${client.id}`} className="inline-flex min-h-11 min-w-0 items-center gap-3 font-semibold underline-offset-4 hover:underline">
      <Avatar name={client.name} />
      <span className="min-w-0 truncate">{client.name}</span>
    </Link>
  );
}

// --- Dag -----------------------------------------------------------------------

/** Per cliënt wat er die dag gebeurde. Wie trainde staat bovenaan. */
export function DayView({ clients, date, today, named }: Omit<ViewProps, "linkTo"> & { date: string }) {
  const trained = (client: ClientData) => client.details.some((detail) => detail.status === "completed");
  const active = clients.filter((client) => client.details.length > 0).toSorted((a, b) => Number(trained(b)) - Number(trained(a)));
  const quiet = clients.filter((client) => client.details.length === 0);

  return (
    <div className="flex flex-col gap-3">
      {active.map((client) => (
        <Card key={client.id}>
          {named && (
            <h3>
              <ClientName client={client} />
            </h3>
          )}
          {client.details.map((detail) => (
            <DaySession key={detail.id} client={client} detail={detail} today={today} />
          ))}
        </Card>
      ))}

      {quiet.length > 0 && (
        <Card>
          <h3 className="mb-1 font-semibold">{active.length > 0 || !named ? "Geen training op deze dag" : "Niemand trainde op deze dag"}</h3>
          <ul className="divide-y divide-tint/10">
            {quiet.map((client) => {
              // Enkel vandaag en later: of een schemadag in het verleden gemist is of
              // op een andere dag gedaan, kunnen we niet zeker weten.
              const expected = date >= today && isSchemaDay(date, client.schema) ? client.schemaDays.find((day) => day.weekday === weekdayIndex(date)) : null;
              return (
                <li key={client.id} className="flex items-center justify-between gap-3 py-2">
                  {named && <ClientName client={client} />}
                  <span className="text-right text-sm text-chalk/70">
                    {expected ? (
                      <>
                        Op het schema: <span className="block font-semibold text-chalk">{expected.name}</span>
                      </>
                    ) : client.lastWorkout ? (
                      `Laatst ${relativeDays(client.lastWorkout, today)}`
                    ) : (
                      "Nog nooit getraind"
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

function DaySession({ client, detail, today }: { client: ClientData; detail: WorkoutDetail; today: string }) {
  const done = detail.status === "completed";
  const exercises = detail.workout_exercises.filter((we) => !done || we.performed);
  return (
    <article className="mt-3 border-t border-tint/10 pt-3 first:mt-0 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-lg font-bold">{detail.title ?? "Training"}</h4>
        {detail.duration_minutes ? <span className="text-sm text-chalk/60">{detail.duration_minutes} min</span> : null}
        {!done && <Badge>{detail.date < today ? "Niet gelogd" : "Gepland"}</Badge>}
        {done && <Badge strong={detail.workout_feedback.length === 0}>{detail.workout_feedback.length === 0 ? "Nog geen feedback" : "✓ Feedback gegeven"}</Badge>}
      </div>
      <ul className="mt-2 divide-y divide-tint/10">
        {exercises.map((we) => (
          <li key={we.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
            <span className="font-medium">{we.exercise?.name ?? "Onbekende oefening"}</span>
            <span className="text-chalk/80 tabular-nums">
              {done ? summarizeSets(we.workout_sets) : `${we.target_sets ?? "?"} × ${we.target_reps ?? "?"}${we.target_intensity ? ` @ ${we.target_intensity}` : ""}`}
            </span>
            {we.notes && <span className="w-full text-sm text-chalk/70">“{we.notes}”</span>}
          </li>
        ))}
      </ul>
      {detail.notes && <p className="mt-2 text-sm whitespace-pre-wrap text-chalk/80">“{detail.notes}”</p>}
      <Link href={workoutHref(client.id, detail.id)} className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
        {done ? "Bekijken en feedback geven" : "Bekijken en gewichten voorstellen"}
      </Link>
    </article>
  );
}

// --- Week ----------------------------------------------------------------------

/** Een raster: per cliënt zeven dagen, met de score en check-in van die week. */
export function WeekView({ clients, monday, today, linkTo, named }: ViewProps & { monday: string }) {
  return (
    <div className="flex flex-col gap-3">
      {clients.map((client) => (
        <Card key={client.id}>
          <div className="mb-3 flex items-center justify-between gap-3">
            {/* Zonder naam blijft de kop bestaan, zodat de score rechts staat en benoemd is. */}
            <h3 className="min-w-0 font-semibold">{named ? <ClientName client={client} /> : "Trainingen"}</h3>
            <Score {...weekScore(client.sessions, monday, client.schema)} />
          </div>
          <ClientWeek client={client} monday={monday} today={today} linkTo={linkTo} />
        </Card>
      ))}
    </div>
  );
}

/** De week van één cliënt: zeven dagen en de check-in. */
function ClientWeek({ client, monday, today, linkTo }: { client: ClientData; monday: string; today: string; linkTo: LinkTo }) {
  const checkin = client.checkins.find((item) => item.week_start === monday);
  return (
    <>
      <ol className="grid grid-cols-7 gap-1">
        {daysOfWeek(monday).map((day) => (
          <DayCell key={day} client={client} day={day} today={today} linkTo={linkTo} />
        ))}
      </ol>
      <div className="mt-3 border-t border-tint/10 pt-3 text-sm">
        {checkin ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-semibold">Check-in{checkin.score !== null && ` ${checkin.score}/10`}</span>
            <Rated label="Training" value={checkin.training} kind="gevoel" />
            <Rated label="Motivatie" value={checkin.motivation} kind="gevoel" />
            <Rated label="Pijn" value={checkin.pain} kind="pijn" />
            {checkin.feedback && <p className="w-full text-chalk/80">“{checkin.feedback}”</p>}
          </div>
        ) : (
          <p className="text-chalk/60">{monday > today ? "Deze week moet nog komen" : "Geen check-in voor deze week"}</p>
        )}
      </div>
    </>
  );
}

function Rated({ label, value, kind }: { label: string; value: Checkin["pain"]; kind: "gevoel" | "pijn" }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-chalk/70">
      {label} <RatingBadge value={value} kind={kind} />
    </span>
  );
}

function DayCell({ client, day, today, linkTo }: { client: ClientData; day: string; today: string; linkTo: LinkTo }) {
  const sessions = client.sessions.filter((session) => session.date === day);
  const session = sessions.find((item) => item.status === "completed") ?? sessions[0];
  const done = session?.status === "completed";
  const expected = !session && day >= today && isSchemaDay(day, client.schema);
  const status = done ? "getraind" : session ? (day < today ? "niet gelogd" : "gepland") : expected ? "op het schema" : "geen training";
  const text = `${formatDate(day, { weekday: "long", day: "numeric", month: "long" })}: ${status}${session?.title ? `, ${session.title}` : ""}`;
  const box = cn(
    "flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-sm tabular-nums",
    done ? "bg-primary font-bold text-on-primary" : session || expected ? "border-2 border-dashed border-input" : "bg-tint/5 text-chalk/60",
  );
  const content = (
    <span aria-hidden="true" className="flex flex-col items-center gap-1">
      <span className={cn("text-xs", day === today && "font-bold underline underline-offset-4")}>
        {formatDate(day, { weekday: "short" })} {formatDate(day, { day: "numeric" })}
      </span>
      {done ? <CheckIcon className="size-5" strokeWidth={3} /> : session && day < today ? "?" : session || expected ? "○" : "–"}
    </span>
  );
  return (
    <li aria-current={day === today ? "date" : undefined}>
      {/* Eén sessie: meteen naar die training. Meer op één dag: naar de dagweergave met allemaal. */}
      <Link
        href={sessions.length === 1 ? workoutHref(client.id, session.id) : linkTo(client.id, "dag", day)}
        aria-label={text}
        title={text}
        className={cn(box, done ? "hover:bg-primary/85" : "hover:bg-tint/10")}
      >
        {content}
      </Link>
    </li>
  );
}

function Score({ done, total }: { done: number; total: number }) {
  return (
    <p className="shrink-0 text-sm text-chalk/60">
      <span className="text-xl font-bold text-chalk tabular-nums">{done}</span>
      {total > 0 && <span className="tabular-nums"> / {total}</span>} gedaan
    </p>
  );
}

// --- Blok ----------------------------------------------------------------------

/** Per cliënt elke week van het blok: gedaan tegenover voorzien, cijfer en pijn. */
export function BlockView({ clients, today, linkTo, named }: ViewProps) {
  return (
    <div className="flex flex-col gap-3">
      {clients.map((client) => (
        <Card key={client.id}>
          {named && (
            <h3>
              <ClientName client={client} />
            </h3>
          )}
          {!client.hasBlocks && (
            <p className="mt-1 text-sm text-chalk/70">
              Nog geen blokken, dus je ziet de weken per maand.{" "}
              <Link href={`/trainer/clients/${client.id}?tab=schema`} className="inline-flex min-h-11 items-center font-semibold text-chalk underline underline-offset-4">
                Blok aanmaken
              </Link>
            </p>
          )}
          {client.periods.map((period) => (
            <PeriodWeeks key={period.key} client={client} period={period} today={today} linkTo={linkTo} />
          ))}
        </Card>
      ))}
    </div>
  );
}

function PeriodWeeks({ client, period, today, linkTo }: { client: ClientData; period: Period; today: string; linkTo: LinkTo }) {
  const weeks = period.mondays.map((monday) => ({ monday, phase: weekPhase(monday, today), ...weekScore(client.sessions, monday, client.schema) }));
  // Het totaal telt enkel weken die al begonnen zijn, anders lijkt elk lopend blok achter te lopen.
  const started = weeks.filter((week) => week.phase !== "later");
  return (
    <section className="mt-3 border-t border-tint/10 pt-3 first:mt-0 first:border-0 first:pt-0">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h4 className="font-semibold first-letter:uppercase">{period.label}</h4>
        <Score done={started.reduce((sum, week) => sum + week.done, 0)} total={started.reduce((sum, week) => sum + week.total, 0)} />
      </div>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {weeks.map(({ monday, phase, done, total }, index) => {
          const checkin = client.checkins.find((item) => item.week_start === monday);
          return (
            <li key={monday} aria-current={phase === "bezig" ? "step" : undefined}>
              <Link
                href={linkTo(client.id, "week", monday)}
                scroll={false}
                className={cn("block h-full rounded-xl bg-tint/5 p-3 hover:bg-tint/10", phase === "bezig" && "outline-2 outline-primary")}
              >
                <span className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold">Week {index + 1}</span>
                  {phase !== "voorbij" && <span className="text-xs text-chalk/70">{phase === "bezig" ? "bezig" : "komt nog"}</span>}
                </span>
                <span className="block text-xs text-chalk/60">{formatWeekRange(monday)}</span>
                <span className="mt-2 block text-xl font-bold tabular-nums">
                  {done}
                  {total > 0 && <span className="text-base font-normal text-chalk/60"> / {total}</span>}
                </span>
                <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-tint/15">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${total > 0 ? Math.min(100, (done / total) * 100) : 0}%` }} />
                </span>
                <span className="mt-2 flex min-h-6 flex-wrap items-center gap-1.5 text-xs text-chalk/70">
                  {checkin ? (
                    <>
                      {checkin.score !== null && <span className="tabular-nums">{checkin.score}/10</span>}
                      {checkin.pain && (
                        <>
                          Pijn <RatingBadge value={checkin.pain} kind="pijn" />
                        </>
                      )}
                    </>
                  ) : (
                    phase === "voorbij" && "Geen check-in"
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
