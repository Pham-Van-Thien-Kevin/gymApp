// Server Component: alle cliënten opvolgen per dag, per week of per blok. Welke
// weergave, datum en cliënt je ziet, staat in de URL: de terugknop werkt en je kan een
// week als bladwijzer bewaren. Lezen gebeurt met de bestaande queries uit lib/data.ts;
// RLS zorgt dat een trainer enkel eigen cliënten ziet.
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { formatWeekRange } from "@/lib/blocks";
import { cn } from "@/lib/cn";
import { getActiveAssignment, getCheckins, getMemberActivity, getTrainingBlocks, getWorkoutDetail, getWorkouts } from "@/lib/data";
import { addDays, formatDate, relativeDays, startOfWeek, todayISO } from "@/lib/dates";
import { VIEWS, clientPeriods, daysOfWeek, followupHref, parseFollowup, type FollowupQuery, type SchemaInfo } from "@/lib/followup";
import { buttonVariants } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/layout";
import { SEGMENT, SEGMENTS } from "@/components/ui/segments";
import { BlockView, DayView, WeekView, type ClientData } from "./views";

export const metadata: Metadata = { title: "Opvolging" };

export default async function FollowupPage({ searchParams }: PageProps<"/trainer/opvolging">) {
  const trainer = await requireRole("trainer");
  const today = todayISO();
  const members = (await getMemberActivity()).filter((member) => member.trainer_id === trainer.id);
  const asked = parseFollowup(await searchParams, today);
  // Een onbekende cliënt in de URL? Dan gewoon iedereen.
  const query: FollowupQuery = { ...asked, client: members.some((member) => member.member_id === asked.client) ? asked.client : null };
  const { view, date, client } = query;
  const shown = client ? members.filter((member) => member.member_id === client) : members;
  const monday = startOfWeek(date);

  if (members.length === 0) {
    return (
      <>
        <PageHeader title="Opvolging" />
        <EmptyState title="Nog geen cliënten">Zodra een sporter je uitnodigingscode invult, volg je hier elke dag, week en elk blok op.</EmptyState>
      </>
    );
  }

  // Per cliënt halen we enkel op wat deze weergave nodig heeft, en alles tegelijk.
  const clients: ClientData[] = await Promise.all(
    shown.map(async (member) => {
      const id = member.member_id;
      const blocks = view === "blok" ? await getTrainingBlocks(id) : [];
      const periods = view === "blok" ? clientPeriods(blocks, today).slice(0, client ? undefined : 1) : [];
      const from = view === "dag" ? date : view === "week" ? monday : (periods.at(-1)?.mondays[0] ?? today);
      const until = view === "dag" ? date : view === "week" ? addDays(monday, 6) : addDays(periods[0]?.mondays.at(-1) ?? today, 6);
      const [assignment, workouts, checkins] = await Promise.all([
        getActiveAssignment(id),
        // Nieuwste eerst tot en met "until"; de limiet is ruim genoeg voor de getoonde periode.
        getWorkouts(id, { until, limit: view === "blok" ? 500 : view === "week" ? 30 : 6 }),
        view === "dag" ? Promise.resolve([]) : getCheckins(id, 60),
      ]);
      const sessions = workouts.items.filter((workout) => workout.date >= from);
      // Enkel de dagweergave toont wát er gedaan is, dus enkel daar halen we de sets op.
      const details = view === "dag" ? await Promise.all(sessions.map((session) => getWorkoutDetail(session.id))) : [];
      const schema: SchemaInfo = assignment && { start: assignment.start_date, weekdays: assignment.program.program_days.map((day) => day.weekday) };
      return {
        id,
        name: member.full_name,
        lastWorkout: member.last_workout_date,
        sessions,
        details: details.filter((detail) => detail !== null),
        checkins,
        periods,
        hasBlocks: blocks.length > 0,
        schema,
        schemaDays: assignment?.program.program_days ?? [],
      };
    }),
  );

  const step = view === "week" ? 7 : 1;
  const heading =
    view === "dag"
      ? formatDate(date, { weekday: "long", day: "numeric", month: "long" })
      : view === "week"
        ? `Week van ${formatWeekRange(monday)}`
        : client
          ? "Alle blokken"
          : "Huidig blok";
  const isNow = view === "dag" ? date === today : monday === startOfWeek(today);

  return (
    <>
      <PageHeader title="Opvolging" description="Wie trainde wanneer, en wat deden ze?" />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <nav aria-label="Weergave" className={cn(SEGMENTS, "grid-cols-3 lg:w-80")}>
          {VIEWS.map(({ value, label }) => (
            <Link
              key={value}
              href={followupHref({ ...query, view: value })}
              aria-current={view === value ? "page" : undefined}
              className={cn(SEGMENT, view === value && "bg-primary text-on-primary hover:bg-primary/85")}
            >
              {label}
            </Link>
          ))}
        </nav>
        {/* Iedereen, of inzoomen op één cliënt. Veel cliënten? Dan scrolt enkel deze rij. */}
        <nav aria-label="Cliënt" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:min-w-0 lg:flex-1 lg:px-1">
          {[{ member_id: null, full_name: "Iedereen" }, ...members].map((member) => (
            <Link
              key={member.member_id ?? "iedereen"}
              href={followupHref({ ...query, client: member.member_id })}
              aria-current={client === member.member_id ? "true" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold",
                client === member.member_id ? "bg-chalk text-ink" : "bg-tint/10 hover:bg-tint/20",
              )}
            >
              {member.full_name}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mb-4 flex min-h-11 items-center gap-1">
        <h2 className="min-w-0 flex-1 text-xl font-bold tracking-tight first-letter:uppercase">
          {heading}
          {view === "dag" && <span className="ml-2 text-base font-normal text-chalk/60">{relativeDays(date, today)}</span>}
        </h2>
        {view !== "blok" && (
          <>
            {!isNow && (
              <Link href={followupHref({ ...query, date: today })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                {view === "dag" ? "Vandaag" : "Deze week"}
              </Link>
            )}
            <Link
              href={followupHref({ ...query, date: addDays(date, -step) })}
              aria-label={view === "dag" ? "Vorige dag" : "Vorige week"}
              className={buttonVariants({ variant: "secondary", size: "icon" })}
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Link>
            <Link
              href={followupHref({ ...query, date: addDays(date, step) })}
              aria-label={view === "dag" ? "Volgende dag" : "Volgende week"}
              className={buttonVariants({ variant: "secondary", size: "icon" })}
            >
              <ChevronRightIcon aria-hidden="true" />
            </Link>
          </>
        )}
      </div>

      {view === "dag" && (
        <>
          <Card className="mb-4 p-2 sm:p-2">
            <ol className="grid grid-cols-7 gap-1" aria-label="Dagen van deze week">
              {daysOfWeek(monday).map((day) => (
                <li key={day}>
                  <Link
                    href={followupHref({ ...query, date: day })}
                    aria-current={day === date ? "date" : undefined}
                    aria-label={formatDate(day, { weekday: "long", day: "numeric", month: "long" })}
                    className={cn(
                      "flex min-h-14 flex-col items-center justify-center rounded-lg text-sm",
                      day === date ? "bg-primary font-bold text-on-primary" : "hover:bg-tint/10",
                    )}
                  >
                    <span className="text-xs">{formatDate(day, { weekday: "short" })}</span>
                    <span className={cn("tabular-nums", day === today && "underline underline-offset-4")}>{formatDate(day, { day: "numeric" })}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
          <DayView clients={clients} date={date} today={today} />
        </>
      )}
      {view === "week" && <WeekView clients={clients} monday={monday} today={today} />}
      {view === "blok" && <BlockView clients={clients} today={today} />}
    </>
  );
}
