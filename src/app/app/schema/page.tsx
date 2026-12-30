// Server Component: toont het actieve schema dat de trainer toewees.
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getActiveAssignment, getPreviousPerformances } from "@/lib/data";
import { programWeights } from "@/lib/next-weight";
import { formatLongDate, todayISO } from "@/lib/dates";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/layout";
import { ProgramView } from "@/components/program-view";
import { BlockProgress } from "@/components/block-progress";

export const metadata: Metadata = { title: "Schema" };

export default async function SchemaPage() {
  const profile = await requireRole("member");
  const assignment = await getActiveAssignment(profile.id);

  if (!assignment) {
    return (
      <>
        <PageHeader title="Schema" />
        <EmptyState
          title="Nog geen schema"
          action={
            <ButtonLink href={profile.trainer_id ? "/app/log?vrij=1" : "/app/instellingen"} variant="secondary">
              {profile.trainer_id ? "Vrije training loggen" : "Trainer koppelen"}
            </ButtonLink>
          }
        >
          {profile.trainer_id
            ? "Je trainer heeft je nog geen schema toegewezen."
            : "Koppel je aan een trainer om een schema te krijgen."}
        </EmptyState>
      </>
    );
  }

  const { program } = assignment;
  // Gewicht per oefening, op basis van wat je vorige keer deed.
  const exercises = program.program_days.flatMap((day) => day.program_exercises);
  const loads = programWeights(exercises, await getPreviousPerformances(profile.id, exercises.flatMap((pe) => (pe.exercise ? [pe.exercise.id] : []))));
  return (
    <>
      <PageHeader
        eyebrow={`Actief sinds ${formatLongDate(assignment.start_date)}`}
        title={program.name}
        description={program.description}
      />
      <BlockProgress assignment={assignment} />
      <ProgramView
        days={program.program_days}
        loads={loads}
        dayAction={(day) => (
          <ButtonLink href={`/app/log?day=${day.id}`} variant="secondary" size="sm">
            Deze dag loggen
          </ButtonLink>
        )}
      />
    </>
  );
}
