// Server Component: de historiek wordt op de server opgehaald, met paginering
// via de URL (?pagina=2), zodat elke pagina een deelbare link heeft. Bovenaan:
// geplande sessies uit je sheet die je nog kan afwerken, en de export naar Excel.
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getCurrentBlockTab, getLoggedExercises, getPlannedWorkouts, getWorkoutStatuses, getWorkouts } from "@/lib/data";
import { calendarMonth, parseHistoryQuery, stepMonth } from "@/lib/history";
import { HistoryFilters, HistoryPagination } from "@/components/history-filters";
import { summarizeMonths } from "@/lib/blocks";
import { MonthOverview } from "@/components/month-overview";
import { shiftMonth } from "./actions";
import { addDays, relativeDays, todayISO } from "@/lib/dates";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { EmptyState, PageHeader, Section } from "@/components/ui/layout";
import { DateTile } from "@/components/ui/date-tile";
import { TrainingCalendar } from "@/components/training-calendar";
import { WorkoutList } from "@/components/workout-list";

export const metadata: Metadata = { title: "Historiek" };

const PAGE_SIZE = 20;

export default async function HistoryPage({ searchParams }: PageProps<"/app/history">) {
  const profile = await requireRole("member");
  const params = await searchParams;
  const { filter, exercise, page } = parseHistoryQuery(params);
  const filtered = filter !== "alles" || exercise !== null;
  const today = todayISO();
  const [{ items, total }, planned, statuses, currentBlock, exercises] = await Promise.all([
    getWorkouts(profile.id, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, filter, exerciseId: exercise }),
    getPlannedWorkouts(profile.id, 20),
    // Twee maanden terug is genoeg voor "deze maand en de vorige".
    getWorkoutStatuses(profile.id, addDays(today, -70)),
    getCurrentBlockTab(profile.id),
    getLoggedExercises(profile.id),
  ]);
  // Het maandoverzicht en de open sessies horen bij de gewone lijst, niet bij een gefilterde.
  const overview = page === 1 && !filtered;
  const months = summarizeMonths(statuses, today).slice(0, 2);
  // De kalender: een maand met de maand ervoor. 100 trainingen is ruim genoeg voor die twee.
  const latest = overview ? (await getWorkouts(profile.id, { filter: "gedaan", until: today, limit: 1 })).items[0]?.date : undefined;
  const month = calendarMonth(params.maand, latest, today);
  const previousMonth = stepMonth(month, -1);
  const nextMonth = stepMonth(month, 1);
  const trained = overview ? await getWorkouts(profile.id, { filter: "gedaan", until: addDays(nextMonth, -1), limit: 100 }) : { items: [], total: 0 };
  // Is er nog iets ouder dan de twee maanden in beeld? Enkel dan kan je verder terug.
  const hasOlder = trained.total > trained.items.filter((workout) => workout.date >= previousMonth).length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Historiek"
        description={filtered ? `${total} trainingen gevonden` : `${total} trainingen`}
        actions={
          (total > 0 || filtered) && (
            // Een gewone <a>: het is een bestand, geen pagina. "download" vraagt de browser het op te slaan.
            <a href="/app/export" download className={buttonVariants()}>
              <DownloadIcon aria-hidden="true" />
              Exporteren naar Excel
            </a>
          )
        }
      />
      {overview && total > 0 && (
        <Section
          title="Wanneer trainde je?"
          action={
            <nav aria-label="Andere maand" className="flex gap-1">
              {hasOlder && (
                <Link href={`/app/history?maand=${previousMonth.slice(0, 7)}`} scroll={false} aria-label="Vorige maand" className={buttonVariants({ variant: "secondary", size: "icon" })}>
                  <ChevronLeftIcon aria-hidden="true" />
                </Link>
              )}
              {nextMonth <= today && (
                <Link href={`/app/history?maand=${nextMonth.slice(0, 7)}`} scroll={false} aria-label="Volgende maand" className={buttonVariants({ variant: "secondary", size: "icon" })}>
                  <ChevronRightIcon aria-hidden="true" />
                </Link>
              )}
            </nav>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Op gsm de nieuwste maand eerst; op desktop staan ze naast elkaar. */}
            {[month, previousMonth].map((shown) => (
              <TrainingCalendar key={shown} month={shown} today={today} workouts={trained.items} hrefBase="/app/history" />
            ))}
          </div>
        </Section>
      )}
      {overview && months.length > 0 && (
        <Section title="Per maand">
          <MonthOverview months={months} shiftAction={shiftMonth} currentBlock={currentBlock} />
        </Section>
      )}
      {overview && planned.total > 0 && (
        <Section title={`Nog af te werken (${planned.total})`}>
          <p className="-mt-2 mb-4 text-sm text-chalk/60">Uit je sheet, nog niet gelogd. Ze blijven open tot je aan een nieuwer blok begint. Tip: klik op een week hierboven.</p>
          <ul className="divide-y divide-tint/10 rounded-xl bg-card px-4">
            {planned.items.map((workout) => (
              <li key={workout.id} className="flex min-h-16 items-center gap-4 py-3 sm:px-2">
                <DateTile date={workout.date} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{workout.title ?? "Training"}</p>
                  <p className="text-sm text-chalk/60">
                    {workout.exercise_count} oefeningen · {relativeDays(workout.date)}
                  </p>
                </div>
                <ButtonLink href={`/app/log?gepland=${workout.id}`} size="sm" aria-label={`${workout.title ?? "Training"} afwerken`}>
                  Afwerken
                </ButtonLink>
              </li>
            ))}
          </ul>
          {planned.total > planned.items.length && (
            <p className="mt-3 text-sm text-chalk/60">
              Nog {planned.total - planned.items.length} sessies: klik op een week hierboven.
            </p>
          )}
        </Section>
      )}
      <Section title={overview ? "Alle trainingen" : undefined}>
        {(total > 0 || filtered) && <HistoryFilters base="/app/history" filter={filter} exercise={exercise} exercises={exercises} />}
        {total === 0 && filtered ? (
          <EmptyState
            title="Geen trainingen gevonden"
            action={
              <ButtonLink href="/app/history" variant="secondary">
                Filters wissen
              </ButtonLink>
            }
          >
            Probeer een andere filter of oefening.
          </EmptyState>
        ) : total === 0 ? (
          <EmptyState
            title="Nog geen trainingen"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <ButtonLink href="/app/log">Training loggen</ButtonLink>
                <ButtonLink href="/app/import" variant="secondary">
                  Importeren uit Google Sheets
                </ButtonLink>
              </div>
            }
          >
            Log je eerste training of importeer je oude trainingen.
          </EmptyState>
        ) : (
          <WorkoutList workouts={items} hrefBase="/app/history" currentBlock={currentBlock} byMonth />
        )}
        <HistoryPagination base="/app/history" filter={filter} exercise={exercise} page={page} pages={pages} />
      </Section>
    </>
  );
}
