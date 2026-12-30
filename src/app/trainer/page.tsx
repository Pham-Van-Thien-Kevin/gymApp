// Server Component: het overzicht van alle cliënten. Eén query op de view
// member_activity levert per cliënt de laatste training, trainingen deze week
// en de laatste check-in (RLS beperkt het tot je eigen cliënten).
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getMemberActivity, getPlannedSessionsPerWeek } from "@/lib/data";
import { addDays, formatDate, formatWeek, relativeDays, startOfWeek, todayISO } from "@/lib/dates";
import { followupHref } from "@/lib/followup";
import { clientFlags, INACTIVE_AFTER_DAYS, type ClientFlags } from "@/lib/flags";
import type { MemberActivity } from "@/lib/types";
import { Badge, Card, PageHeader, Section, Stat } from "@/components/ui/layout";
import { RATING_LABELS, RatingBadge } from "@/components/rating";
import { Avatar } from "@/components/ui/avatar";
import { loadClient } from "./opvolging/load";
import { WeekView } from "./opvolging/views";
import { InviteCode } from "./invite-code";

export default async function TrainerOverview() {
  const trainer = await requireRole("trainer");
  const today = todayISO();
  const [activity, plannedPerWeek] = await Promise.all([getMemberActivity(), getPlannedSessionsPerWeek()]);

  // Wie aandacht nodig heeft, staat bovenaan.
  const clients = activity
    .filter((client) => client.trainer_id === trainer.id)
    .map((client) => ({ client, flags: clientFlags(client, today) }))
    .sort((a, b) => Number(b.flags.needsAttention) - Number(a.flags.needsAttention) || a.client.full_name.localeCompare(b.client.full_name));

  const monday = startOfWeek(today);
  const week = await Promise.all(clients.map(({ client }) => loadClient(client, { from: monday, until: addDays(monday, 6) })));

  const attention = clients.filter((c) => c.flags.needsAttention).length;
  const trainedThisWeek = clients.filter((c) => c.client.workouts_this_week > 0).length;

  return (
    <>
      <PageHeader eyebrow={formatDate(today, { weekday: "long", day: "numeric", month: "long" })} title="Cliënten" />

      {clients.length === 0 ? (
        // Enkel nu groot in beeld: heb je cliënten, dan vind je de code bij Instellingen.
        <Card>
          <h2 className="text-lg font-semibold">Nog geen cliënten</h2>
          <p className="mt-1 mb-5 text-chalk/70">Geef je uitnodigingscode aan je sporters. Zodra ze die invullen, verschijnen ze hier.</p>
          <InviteCode code={trainer.invite_code ?? "------"} />
        </Card>
      ) : (
        <>
          <Section>
            {/* Desktop: tabel. Mobiel: kaartjes (een brede tabel past niet op een gsm). */}
            <div className="hidden rounded-2xl bg-card px-5 md:block">
            <table className="w-full text-left">
              <caption className="sr-only">Cliënten met laatste training, trainingen deze week en laatste check-in</caption>
              <thead className="text-sm text-chalk/60">
                <tr className="border-b border-tint/15">
                  <th scope="col" className="py-3 font-medium">Cliënt</th>
                  <th scope="col" className="font-medium">Laatste training</th>
                  <th scope="col" className="font-medium">Deze week (schema)</th>
                  <th scope="col" className="font-medium">Laatste check-in</th>
                  <th scope="col" className="font-medium">
                    <span className="sr-only">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {clients.map(({ client, flags }) => (
                  <tr key={client.member_id} className="border-b border-tint/10 last:border-0">
                    <th scope="row" className="py-2 pr-4">
                      <Link href={`/trainer/clients/${client.member_id}`} className="inline-flex min-h-11 items-center gap-3 font-semibold underline-offset-4 hover:underline">
                        <Avatar name={client.full_name} />
                        {client.full_name}
                      </Link>
                    </th>
                    <td className="pr-4">
                      <LastWorkout client={client} flags={flags} />
                    </td>
                    <td className="pr-4">
                      <Adherence done={client.workouts_this_week} planned={plannedPerWeek[client.member_id] ?? 0} />
                    </td>
                    <td className="pr-4">
                      <LastCheckin client={client} />
                    </td>
                    <td className="text-right">
                      <Flags flags={flags} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            <ul className="flex flex-col gap-3 md:hidden">
              {clients.map(({ client, flags }) => (
                <li key={client.member_id}>
                  <Link
                    href={`/trainer/clients/${client.member_id}`}
                    className="block rounded-2xl bg-card p-4 transition hover:bg-card-hover"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={client.full_name} />
                      <p className="min-w-0 flex-1 text-lg font-semibold">{client.full_name}</p>
                      <Flags flags={flags} />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <dt className="text-chalk/60">Laatste training</dt>
                        <dd>
                          <LastWorkout client={client} flags={flags} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-chalk/60">Deze week</dt>
                        <dd>
                          <Adherence done={client.workouts_this_week} planned={plannedPerWeek[client.member_id] ?? 0} />
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-chalk/60">Laatste check-in</dt>
                        <dd>
                          <LastCheckin client={client} />
                        </dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>

          {/* Meteen zichtbaar, zonder klik: wie trainde welke dag van deze week. */}
          <Section
            title="Deze week, dag per dag"
            action={
              <Link href="/trainer/opvolging?weergave=week" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
                Andere weken en blokken →
              </Link>
            }
          >
            <WeekView clients={week} monday={monday} today={today} named linkTo={(client, view, date) => followupHref({ client, view, date })} />
          </Section>

          <Section title="Samenvatting">
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Cliënten" value={clients.length} />
              <Stat label="Trainden deze week" value={trainedThisWeek} />
              <Stat label="Aandacht nodig" value={attention} hint={attention ? "bovenaan de lijst" : "alles in orde"} />
            </div>
          </Section>
        </>
      )}
    </>
  );
}

/**
 * Trainingen deze week tegenover het schema: "2 / 4" met een balkje. Zonder
 * schema enkel het aantal. De balk is versiering (aria-hidden); de tekst zegt alles.
 */
function Adherence({ done, planned }: { done: number; planned: number }) {
  if (planned === 0) return <span className="text-xl font-bold tabular-nums">{done}</span>;
  return (
    <span className="flex min-w-24 flex-col gap-1">
      <span className="tabular-nums">
        <span className="text-xl font-bold">{done}</span>
        <span className="text-chalk/60"> / {planned}</span>
      </span>
      <span aria-hidden="true" className="h-1.5 w-24 overflow-hidden rounded-full bg-tint/15">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (done / planned) * 100)}%` }} />
      </span>
    </span>
  );
}

function LastWorkout({ client, flags }: { client: MemberActivity; flags: ClientFlags }) {
  if (!client.last_workout_date) return <span className="text-chalk/60">Nog nooit</span>;
  return (
    <span className={flags.inactive ? "font-bold" : undefined}>
      {formatDate(client.last_workout_date)} <span className="text-chalk/60">· {relativeDays(client.last_workout_date)}</span>
    </span>
  );
}

function LastCheckin({ client }: { client: MemberActivity }) {
  if (!client.last_checkin_week) return <span className="text-chalk/60">Geen</span>;
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="text-chalk/70 first-letter:uppercase">{formatWeek(client.last_checkin_week)}</span>
      <RatingBadge value={client.last_checkin_pain} label="Pijn" kind="pijn" />
      {client.last_checkin_score !== null && <span className="tabular-nums text-chalk/70">· {client.last_checkin_score}/10</span>}
    </span>
  );
}

// Markering met symbool + tekst, nooit enkel kleur.
function Flags({ flags }: { flags: ClientFlags }) {
  if (!flags.needsAttention) return <span className="text-sm text-chalk/60">OK</span>;
  return (
    <span className="inline-flex flex-wrap justify-end gap-1">
      {flags.inactive && (
        <Badge strong>
          <span aria-hidden="true">▲</span>
          {flags.daysSinceWorkout === null ? "Nog niet getraind" : `${INACTIVE_AFTER_DAYS}+ dagen inactief`}
        </Badge>
      )}
      {flags.pain && (
        <Badge strong>
          <span aria-hidden="true">▲</span>
          Pijn: {RATING_LABELS.pijn.BAD}
        </Badge>
      )}
    </span>
  );
}
