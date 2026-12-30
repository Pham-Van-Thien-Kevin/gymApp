// Server Component: alles over één cliënt, opgedeeld in tabbladen (?tab=...).
// Zo blijft elke tab kort genoeg voor een gsm en halen we enkel de data op die
// de tab nodig heeft. Elk blok hergebruikt dezelfde componenten als de
// gebruikersapp; RLS zorgt dat de trainer enkel data van eigen cliënten krijgt.
import Link from "next/link";
import { getActiveAssignment, getBodyMetrics, getCheckins, getCurrentBlockTab, getImportBatches, getLoggedExercises, getPlannedWorkouts, getProgramLoads, getStrengthTests, getTrainingBlocks, getWorkouts, numericBlock } from "@/lib/data";
import { historyHref, parseHistoryQuery } from "@/lib/history";
import { addDays, formatDate, formatLongDate, startOfWeek, todayISO } from "@/lib/dates";
import { clientFlags } from "@/lib/flags";
import { parseFollowup, type FollowupQuery } from "@/lib/followup";
import { upcomingProgramDays } from "@/lib/program";
import { isUuid } from "@/lib/parse";
import type { MemberActivity } from "@/lib/types";
import { requireClient } from "@/lib/trainer";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { DownloadIcon, UploadIcon } from "lucide-react";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Field, SelectField } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, Card, PageHeader, Section } from "@/components/ui/layout";
import { RATING_LABELS } from "@/components/rating";
import { CheckinList } from "@/components/checkin-list";
import { ProgramView } from "@/components/program-view";
import { BlockProgress } from "@/components/block-progress";
import { WorkoutList } from "@/components/workout-list";
import { UpcomingList } from "@/components/upcoming-list";
import { BodyWeightPanel } from "@/components/progress/body-weight-panel";
import { ProgressPanel } from "@/components/progress/progress-panel";
import { StrengthTable } from "@/components/progress/strength-table";
import { HistoryFilters, HistoryPagination } from "@/components/history-filters";
import { loadClient, loadOptions } from "../../opvolging/load";
import { FollowupPanel } from "../../opvolging/followup-panel";
import { ClientTabs } from "./client-tabs";
import { assignProgram, createBlock, deleteBlock } from "../../actions";

const tabs = [
  { id: "overzicht", label: "Overzicht" },
  { id: "historiek", label: "Historiek" },
  { id: "progressie", label: "Progressie" },
  { id: "schema", label: "Schema & blokken" },
  { id: "checkins", label: "Check-ins" },
] as const;

type Tab = (typeof tabs)[number]["id"];

const HISTORY_PAGE_SIZE = 20;

export default async function ClientPage({ params, searchParams }: PageProps<"/trainer/clients/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { trainer, client } = await requireClient(id);
  const query = await searchParams;
  const tab: Tab = tabs.find((item) => item.id === query.tab)?.id ?? "overzicht";
  const flags = clientFlags(client, todayISO());
  const base = `/trainer/clients/${id}`;

  return (
    <>
      <Link href="/trainer" className="mb-4 inline-flex min-h-11 items-center text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
        ← Alle cliënten
      </Link>
      <PageHeader
        title={client.full_name}
        description={
          <span className="flex flex-wrap gap-1.5">
            {flags.inactive && <Badge strong>▲ {flags.daysSinceWorkout === null ? "Nog niet getraind" : `${flags.daysSinceWorkout} dagen niet getraind`}</Badge>}
            {flags.pain && <Badge strong>▲ Pijn/klachten: {RATING_LABELS.pijn.BAD}</Badge>}
            {!flags.needsAttention && <Badge>Alles in orde</Badge>}
          </span>
        }
        actions={
          <>
            {/* Gewone <a>: een bestand, geen pagina. */}
            <a href={`${base}/export`} download className={buttonVariants()}>
              <DownloadIcon aria-hidden="true" />
              Exporteren (.xlsx)
            </a>
            <ButtonLink href={`${base}/import`} variant="secondary">
              <UploadIcon aria-hidden="true" />
              Importeren
            </ButtonLink>
          </>
        }
      />

      {/* Elke tab is een eigen pagina-adres, dus delen en de terugknop werken. */}
      <ClientTabs tabs={tabs.map(({ id: value, label }) => ({ value, label, href: value === "overzicht" ? base : `${base}?tab=${value}` }))} current={tab}>
        {tab === "overzicht" && <OverviewTab client={client} base={base} query={{ ...parseFollowup(query, todayISO()), client: null }} />}
        {tab === "historiek" && <HistoryTab id={id} base={base} query={query} />}
        {tab === "progressie" && <ProgressTab id={id} exercise={typeof query.exercise === "string" ? query.exercise : undefined} />}
        {tab === "schema" && <SchemaTab id={id} trainerId={trainer.id} />}
        {tab === "checkins" && <CheckinsTab id={id} />}
      </ClientTabs>
    </>
  );
}

/**
 * Wat een trainer eerst wil zien, zonder te klikken: het opvolgpaneel (Dag, Week of
 * Blok, met deze week al open). Daaronder de laatste en de komende trainingen.
 */
async function OverviewTab({ client, base, query }: { client: MemberActivity; base: string; query: FollowupQuery }) {
  const id = client.member_id;
  const today = todayISO();
  const [followup, assignment, recent, planned, checkins, currentBlock, blocks] = await Promise.all([
    loadClient(client, loadOptions(query, true)),
    getActiveAssignment(id),
    getWorkouts(id, { limit: 5, until: today }),
    getPlannedWorkouts(id, 200),
    getCheckins(id, 2),
    getCurrentBlockTab(id),
    getTrainingBlocks(id),
  ]);
  // Komend: sessies uit de sheet na vandaag en de schemadagen van de komende twee weken.
  const upcomingSheet = planned.items.filter((workout) => workout.date > today);
  const upcomingSchema = assignment
    ? upcomingProgramDays(assignment.program.program_days, numericBlock(assignment.program), assignment.start_date, today)
    : [];

  return (
    <div className="grid gap-x-12 xl:grid-cols-2">
      <Section className="xl:col-span-2">
        <FollowupPanel query={query} clients={[followup]} today={today} base={base} />
      </Section>
      <Section
        title="Laatste trainingen"
        action={
          recent.total > recent.items.length && (
            <Link href={`${base}?tab=historiek`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
              Alle {recent.total} →
            </Link>
          )
        }
      >
        <WorkoutList workouts={recent.items} hrefBase={`${base}/workouts`} emptyText="Nog geen trainingen." currentBlock={currentBlock} />
      </Section>
      <Section title="Komende trainingen">
        <UpcomingList planned={upcomingSheet} programDays={upcomingSchema} hrefBase={`${base}/workouts`} blocks={blocks} />
      </Section>
      <Section
        title="Laatste check-ins"
        className="xl:col-span-2"
        action={
          <Link href={`${base}?tab=checkins`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
            Alle check-ins →
          </Link>
        }
      >
        <CheckinList checkins={checkins} />
      </Section>
    </div>
  );
}

/** Alle trainingen tot vandaag, per blokweek, met filters en paginering. */
async function HistoryTab({ id, base, query }: { id: string; base: string; query: Record<string, string | string[] | undefined> }) {
  const today = todayISO();
  const { filter, exercise, page } = parseHistoryQuery(query);
  const filtered = filter !== "alles" || exercise !== null;
  const [workouts, exercises, currentBlock, blocks] = await Promise.all([
    getWorkouts(id, { limit: HISTORY_PAGE_SIZE, offset: (page - 1) * HISTORY_PAGE_SIZE, until: today, filter, exerciseId: exercise }),
    getLoggedExercises(id),
    getCurrentBlockTab(id),
    getTrainingBlocks(id),
  ]);
  const pages = Math.max(1, Math.ceil(workouts.total / HISTORY_PAGE_SIZE));
  const extra = { tab: "historiek" };

  return (
    <Section title={filtered ? `${workouts.total} trainingen gevonden` : `${workouts.total} trainingen`}>
      <HistoryFilters base={base} filter={filter} exercise={exercise} exercises={exercises} extra={extra} showNoFeedback />
      {workouts.total === 0 && filtered ? (
        <p className="text-chalk/70">
          Geen trainingen met deze filters.{" "}
          <Link href={historyHref(base, {}, extra)} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            Filters wissen
          </Link>
        </p>
      ) : (
        <WorkoutList workouts={workouts.items} hrefBase={`${base}/workouts`} emptyText="Nog geen trainingen." currentBlock={currentBlock} blocks={blocks} byWeek />
      )}
      <HistoryPagination base={base} filter={filter} exercise={exercise} page={page} pages={pages} extra={extra} />
    </Section>
  );
}

async function ProgressTab({ id, exercise }: { id: string; exercise?: string }) {
  const [tests, metrics] = await Promise.all([getStrengthTests(id), getBodyMetrics(id)]);
  return (
    <div className="grid gap-x-12 xl:grid-cols-2">
      <Section title="Progressie" className="xl:col-span-2">
        <ProgressPanel memberId={id} exerciseId={exercise} />
      </Section>
      <Section title="Maxima per blok">
        <StrengthTable tests={tests} />
      </Section>
      <Section title="Lichaamsgewicht">
        <BodyWeightPanel metrics={metrics} />
      </Section>
    </div>
  );
}

async function SchemaTab({ id, trainerId }: { id: string; trainerId: string }) {
  const today = todayISO();
  const supabase = await createClient();
  const [assignment, programs, blocks] = await Promise.all([
    getActiveAssignment(id),
    supabase.from("programs").select("id, name").eq("trainer_id", trainerId).order("name"),
    getTrainingBlocks(id),
  ]);
  // Voorgestelde gewichten op basis van de geschatte 1RM's van deze cliënt
  // (RLS laat de trainer de sets van eigen cliënten lezen).
  const loads = assignment
    ? await getProgramLoads(id, assignment.program.program_days.flatMap((day) => day.program_exercises), today)
    : {};
  // Voorstel voor het volgende blok: het nummer na het laatste, vanaf de maandag
  // na het laatste blok (of deze week als er nog geen blok is).
  const lastBlock = blocks.at(-1);
  const nextNumber = Math.max(0, ...blocks.map((block) => block.number)) + 1;
  const nextStart = lastBlock ? addDays(lastBlock.start_date, lastBlock.weeks * 7) : startOfWeek(today);

  return (
    <>
      <Section title="Schema">
        {assignment ? (
          <>
            <p className="mb-4 text-chalk/70">
              <span className="font-semibold text-chalk">{assignment.program.name}</span> · actief sinds{" "}
              {formatLongDate(assignment.start_date)}
            </p>
            <BlockProgress assignment={assignment} />
            <ProgramView days={assignment.program.program_days} loads={loads} />
          </>
        ) : (
          <p className="mb-4 text-chalk/70">Nog geen actief schema.</p>
        )}
        <Card className="mt-6">
          <h3 className="mb-3 font-semibold">{assignment ? "Ander schema toewijzen" : "Schema toewijzen"}</h3>
          {programs.data?.length ? (
            <ActionForm action={assignProgram}>
              <input type="hidden" name="member_id" value={id} />
              <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <SelectField label="Schema" name="program_id" required defaultValue="">
                  <option value="" disabled>
                    Kies een schema…
                  </option>
                  {programs.data.map((program) => (
                    <option key={program.id} value={program.id}>
                      {program.name}
                    </option>
                  ))}
                </SelectField>
                <Field label="Startdatum" name="start_date" type="date" defaultValue={todayISO()} />
                <SubmitButton>Toewijzen</SubmitButton>
              </div>
            </ActionForm>
          ) : (
            <ButtonLink href="/trainer/programs" variant="secondary" size="sm">
              Eerst een schema maken
            </ButtonLink>
          )}
        </Card>
      </Section>

      <Section title="Blokken">
        {blocks.length > 0 ? (
          <ul className="mb-4 divide-y divide-tint/10 rounded-xl bg-card px-4">
            {blocks.map((block) => (
              <li key={block.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold">Blok {block.number}</p>
                  <p className="text-sm text-chalk/60">
                    {/* Laatste dag = zondag van de laatste week. */}
                    {formatDate(block.start_date, { day: "numeric", month: "short", year: "numeric" })} –{" "}
                    {formatDate(addDays(block.start_date, block.weeks * 7 - 1), { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                    {block.weeks} {block.weeks === 1 ? "week" : "weken"}
                  </p>
                </div>
                <ActionForm action={deleteBlock.bind(null, id, block.id)} confirm={{ title: `Blok ${block.number} verwijderen?`, description: "De trainingen zelf blijven staan.", confirmLabel: "Verwijderen" }}>
                  <SubmitButton variant="destructive" size="sm">
                    Verwijderen
                  </SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 text-chalk/70">Nog geen blokken. De historiek toont nu per maand; met blokken zie je &quot;Blok 1 · Week 2&quot;.</p>
        )}
        <Card>
          <h3 className="mb-3 font-semibold">Nieuw blok</h3>
          {/* Na het aanmaken zet React 19 het formulier terug op de nieuwe defaultValues: het volgende blok. */}
          <ActionForm action={createBlock.bind(null, id)}>
            <div className="grid gap-3 sm:grid-cols-[6rem_1fr_6rem_auto] sm:items-end">
              <Field label="Blok" name="number" type="number" inputMode="numeric" min={1} max={99} required defaultValue={nextNumber} />
              <Field label="Start (maandag)" name="start_date" type="date" required defaultValue={nextStart} />
              <Field label="Weken" name="weeks" type="number" inputMode="numeric" min={1} max={16} required defaultValue={4} />
              <SubmitButton>Blok aanmaken</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </Section>

    </>
  );
}

async function CheckinsTab({ id }: { id: string }) {
  const [checkins, imports] = await Promise.all([getCheckins(id, 12), getImportBatches(id)]);
  return (
    <>
      <Section title="Wekelijkse check-ins">
        <CheckinList checkins={checkins} />
      </Section>
      {imports.length > 0 && (
        <Section title="Imports">
          <ul className="divide-y divide-tint/10 rounded-xl bg-card px-4 text-sm">
            {imports.map((batch) => (
              <li key={batch.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-semibold">{batch.sheet_tab}</span>
                <span className="text-chalk/60">
                  {batch.workout_count} trainingen · {batch.source === "link" ? "via link" : "via upload"} ·{" "}
                  {formatLongDate(batch.created_at.slice(0, 10))}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
