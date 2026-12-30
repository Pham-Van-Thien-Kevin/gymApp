// Server Component: haalt alle data op de server op (geen loading-spinners in
// de browser) en stuurt kant-en-klare HTML. Er is hier geen interactiviteit.
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getActiveAssignment, getCheckins, getCurrentBlockTab, getProgramLoads, getWorkoutDates, getWorkoutStatuses, getWorkouts } from "@/lib/data";
import { nextMonday } from "@/lib/blocks";
import { addDays, formatDate, relativeDays, startOfWeek, todayISO } from "@/lib/dates";
import { formatTarget, pickTodaysDay, weekdayLabel } from "@/lib/program";
import { formatNumber, weeklyStreak } from "@/lib/stats";
import { NAV_ITEMS } from "@/components/nav/items";
import { FlameIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, Section } from "@/components/ui/layout";
import { Ring } from "@/components/ui/ring";
import { WeekStrip } from "@/components/week-strip";
import { WorkoutList } from "@/components/workout-list";

const TILES = ["/app/schema", "/app/progress", "/app/history", "/app/checkin"];
const tiles = NAV_ITEMS.member.filter((item) => TILES.includes(item.href));

export default async function MemberHome() {
  const profile = await requireRole("member");
  const today = todayISO();

  // Promise.all: de vijf queries lopen tegelijk in plaats van na elkaar.
  const [assignment, recentDates, recent, checkins, weekStatuses, currentBlock] = await Promise.all([
    getActiveAssignment(profile.id),
    getWorkoutDates(profile.id, addDays(today, -400)),
    getWorkouts(profile.id, { limit: 3 }),
    getCheckins(profile.id, 1),
    getWorkoutStatuses(profile.id, startOfWeek(today)),
    getCurrentBlockTab(profile.id),
  ]);

  const dates = recentDates.map((workout) => workout.date);
  const lastProgramDayId = recentDates.find((workout) => workout.program_day_id)?.program_day_id ?? null;
  const plan = pickTodaysDay(assignment?.program.program_days ?? [], today, lastProgramDayId);
  const doneToday = plan.kind === "training" && recentDates.some((w) => w.date === today && w.program_day_id === plan.day.id);
  const streak = weeklyStreak(dates, today);
  // Deze week: afgewerkt tegenover gepland. Gepland = de sessies van deze week
  // (uit je sheet: afgewerkt + nog te doen), of het aantal dagen in het schema
  // van je trainer als dat meer is.
  const weekRows = weekStatuses.filter((w) => w.date < nextMonday(today));
  const thisWeek = weekRows.filter((w) => w.status === "completed").length;
  const plannedThisWeek = Math.max(weekRows.length, assignment?.program.program_days.length ?? 0);
  const checkinThisWeek = checkins[0]?.week_start === startOfWeek(today) ? checkins[0] : null;
  const firstName = profile.full_name.split(" ")[0] || "sporter";
  // Gewichten voor de training van vandaag, zodat je weet wat je laadt.
  const loads = plan.kind === "training" ? await getProgramLoads(profile.id, plan.day.program_exercises, today) : {};

  const plannedSets = plan.kind === "training" ? plan.day.program_exercises.reduce((sum, e) => sum + (e.target_sets ?? 0), 0) : 0;
  // Onder elke tegel een regel die al iets vertelt, zodat je soms niet hoeft door te klikken.
  const lastWorkout = recent.items[0];
  const hints: Record<string, string> = {
    "/app/schema": assignment?.program.name ?? "Nog geen schema",
    "/app/progress": "1RM en volume",
    "/app/history": lastWorkout ? `Laatst: ${relativeDays(lastWorkout.date)}` : "Nog leeg",
    "/app/checkin": checkinThisWeek ? `✓ Ingevuld${checkinThisWeek.score ? ` · ${checkinThisWeek.score}/10` : ""}` : "Nog in te vullen",
  };

  return (
    <>
      <PageHeader eyebrow={formatDate(today, { weekday: "long", day: "numeric", month: "long" })} title={`Hoi ${firstName}`} />

      <Section title="Vandaag">
        {plan.kind === "none" && (
          <EmptyState
            title="Nog geen schema"
            action={
              // /app/log kiest zelf: een open sessie uit je sheet, of anders een vrije training.
              <ButtonLink href="/app/log" size="lg">
                Start training
              </ButtonLink>
            }
          >
            Zodra je trainer een schema toewijst, zie je hier elke dag je training. Loggen kan nu ook al.
          </EmptyState>
        )}

        {plan.kind === "rest" && (
          <Card>
            <p className="text-2xl font-bold">Rustdag</p>
            <p className="mt-1 text-chalk/70">
              Volgende: <span className="font-semibold text-chalk">{plan.next.name}</span> op {weekdayLabel(plan.next.weekday)?.toLowerCase()}.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <ButtonLink href={`/app/log?day=${plan.next.id}`} variant="secondary">
                Toch trainen
              </ButtonLink>
              <ButtonLink href="/app/log?vrij=1" variant="ghost">
                Vrije training
              </ButtonLink>
            </div>
          </Card>
        )}

        {plan.kind === "training" && (
          <div className="overflow-hidden rounded-3xl bg-card">
            {/* Het enige grote kleurvlak van de pagina: hier begin je. */}
            <div className="relative overflow-hidden bg-linear-to-br from-primary to-glow p-5 text-on-primary sm:p-7">
              <span aria-hidden="true" className="absolute -top-16 -right-12 size-56 rounded-full border-[2.5rem] border-on-primary/10" />
              <div className="relative">
                <p className="font-medium">{doneToday ? "✓ Vandaag al gedaan" : assignment?.program.name}</p>
                <p className="mt-1 text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{plan.day.name}</p>
                <p className="mt-2 tabular-nums">
                  {plan.day.program_exercises.length} {plan.day.program_exercises.length === 1 ? "oefening" : "oefeningen"}
                  {plannedSets > 0 && ` · ${plannedSets} sets`}
                </p>
                <ButtonLink
                  href={`/app/log?day=${plan.day.id}`}
                  size="lg"
                  className="mt-5 w-full bg-on-primary text-primary hover:bg-on-primary/85 sm:w-auto sm:px-10"
                >
                  {doneToday ? "Nog een sessie loggen" : "Start training"}
                </ButtonLink>
              </div>
            </div>
            <div className="px-5 pt-1 pb-3 sm:px-7">
            <ol className="divide-y divide-tint/10">
              {plan.day.program_exercises.map((exercise) => (
                <li key={exercise.id} className="flex items-baseline justify-between gap-4 py-3">
                  <span className="font-medium">
                    {exercise.exercise?.name ?? "Onbekende oefening"}
                    {exercise.optional && <span className="ml-2 text-sm text-chalk/60">(optioneel)</span>}
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums text-chalk/70">
                    {formatTarget(exercise)}
                    {loads[exercise.id] !== undefined && (
                      <span className="block font-semibold text-chalk sm:ml-2 sm:inline">{formatNumber(loads[exercise.id], 2)} kg</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
              <ButtonLink href="/app/log?vrij=1" variant="ghost" size="sm" className="-ml-3">
                Liever een vrije training
              </ButtonLink>
            </div>
          </div>
        )}
      </Section>

      <Section title="Deze week">
        <Card>
          <WeekStrip
            today={today}
            done={weekRows.filter((w) => w.status === "completed").map((w) => w.date)}
            planned={weekRows.filter((w) => w.status === "planned").map((w) => w.date)}
          />
          <div className="mt-4 flex items-center gap-4 border-t border-tint/10 pt-4">
            <Ring value={plannedThisWeek > 0 ? thisWeek / plannedThisWeek : 0} className="size-16">
              <span className="font-bold tabular-nums">
                {thisWeek}
                {plannedThisWeek > 0 && <span className="text-chalk/60">/{plannedThisWeek}</span>}
              </span>
            </Ring>
            <p className="min-w-0 flex-1 text-sm">
              <span className="block text-base font-semibold">
                {plannedThisWeek === 0
                  ? `${thisWeek} ${thisWeek === 1 ? "training" : "trainingen"}`
                  : thisWeek >= plannedThisWeek
                    ? "Week volledig!"
                    : `Nog ${plannedThisWeek - thisWeek} te gaan`}
              </span>
              <span className="text-chalk/60">trainingen deze week</span>
            </p>
            <p className="flex items-center gap-2 text-sm">
              <FlameIcon aria-hidden="true" className="size-6 text-primary" />
              <span>
                <span className="block text-xl leading-none font-bold tabular-nums">{streak}</span>
                <span className="text-chalk/60">{streak === 1 ? "week op rij" : "weken op rij"}</span>
              </span>
            </p>
          </div>
        </Card>
      </Section>

      {/* Grote tegels: alles wat je vaak gebruikt is één tik ver, ook zonder balk onderaan. */}
      <nav aria-label="Snel naar" className="mb-10">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex h-full min-h-28 flex-col justify-between gap-4 rounded-2xl bg-card p-4 transition hover:bg-card-hover active:scale-[0.98]">
                <Icon aria-hidden="true" className="size-6 text-primary" />
                <span className="min-w-0">
                  <span className="block font-semibold">{label}</span>
                  <span className="block truncate text-sm text-chalk/60">{hints[href]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!profile.trainer_id && (
        <Card className="mb-10">
          <p className="font-semibold">Nog niet gekoppeld aan een trainer</p>
          <p className="mt-1 mb-4 text-chalk/70">Vraag je trainer om de uitnodigingscode en vul die in bij Instellingen.</p>
          <ButtonLink href="/app/instellingen" variant="secondary">
            Trainer koppelen
          </ButtonLink>
        </Card>
      )}

      <Section
        title="Recent"
        action={
          <Link href="/app/history" className="inline-flex min-h-11 items-center text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
            Alle trainingen
          </Link>
        }
      >
        <WorkoutList workouts={recent.items} hrefBase="/app/history" currentBlock={currentBlock} />
      </Section>
    </>
  );
}
