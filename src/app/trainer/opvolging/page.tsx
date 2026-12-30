// Server Component: alle cliënten opvolgen per dag, per week of per blok. Welke
// weergave, datum en cliënt je ziet, staat in de URL: de terugknop werkt en je kan een
// week als bladwijzer bewaren. Lezen gebeurt met de bestaande queries uit lib/data.ts;
// RLS zorgt dat een trainer enkel eigen cliënten ziet.
import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { getMemberActivity } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { followupHref, parseFollowup, type FollowupQuery } from "@/lib/followup";
import { EmptyState, PageHeader } from "@/components/ui/layout";
import { ExportMenu } from "@/components/export-menu";
import { FollowupPanel } from "./followup-panel";
import { loadClient, loadOptions } from "./load";

export const metadata: Metadata = { title: "Opvolging" };

export default async function FollowupPage({ searchParams }: PageProps<"/trainer/opvolging">) {
  const trainer = await requireRole("trainer");
  const today = todayISO();
  const members = (await getMemberActivity()).filter((member) => member.trainer_id === trainer.id);
  const asked = parseFollowup(await searchParams, today);
  // Een onbekende cliënt in de URL? Dan gewoon iedereen.
  const query: FollowupQuery = { ...asked, client: members.some((member) => member.member_id === asked.client) ? asked.client : null };
  const { client } = query;
  const shown = client ? members.filter((member) => member.member_id === client) : members;

  if (members.length === 0) {
    return (
      <>
        <PageHeader title="Opvolging" />
        <EmptyState title="Nog geen cliënten">Zodra een sporter je uitnodigingscode invult, volg je hier elke dag, week en elk blok op.</EmptyState>
      </>
    );
  }

  // Per cliënt halen we enkel op wat deze weergave nodig heeft, en alles tegelijk.
  const options = loadOptions(query);
  const clients = await Promise.all(shown.map((member) => loadClient(member, options)));

  return (
    <>
      <PageHeader title="Opvolging" description="Wie trainde wanneer, en wat deden ze?" actions={<ExportMenu clients={shown.map((member) => ({ id: member.member_id, name: member.full_name }))} />} />

      {/* Iedereen, of inzoomen op één cliënt. Veel cliënten? Dan scrolt enkel deze rij. */}
      <nav aria-label="Cliënt" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-1">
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

      <FollowupPanel query={query} clients={clients} today={today} />
    </>
  );
}
