// Server Component: de instellingen van de sporter. De gegevens worden op de
// server gelezen; de formulieren zelf zijn kleine Client Components.
import type { Metadata } from "next";
import { DownloadIcon, SmartphoneIcon, UploadIcon } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ReadOnly, SettingsGroup, SettingsPage } from "@/components/settings/settings";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-dialog";
import { leaveTrainer } from "../profile/actions";
import { JoinTrainerForm, NameForm } from "./settings-forms";

export const metadata: Metadata = { title: "Instellingen" };

export default async function MemberSettingsPage() {
  const profile = await requireRole("member");

  let trainerName: string | null = null;
  if (profile.trainer_id) {
    const supabase = await createClient();
    // RLS laat een member het profiel van zijn eigen trainer lezen.
    const { data } = await supabase.from("profiles").select("full_name").eq("id", profile.trainer_id).maybeSingle();
    trainerName = data?.full_name ?? null;
  }

  return (
    <SettingsPage
      profile={
        <div className="flex flex-col gap-4">
          <NameForm fullName={profile.full_name} />
          <dl>
            <ReadOnly label="E-mailadres" value={profile.email} />
          </dl>
        </div>
      }
    >
      <SettingsGroup title="Trainer">
        {profile.trainer_id ? (
          <>
            <p className="text-sm text-chalk/60">Gekoppeld aan</p>
            <p className="text-xl font-bold">{trainerName ?? "Je trainer"}</p>
            <p className="mt-2 mb-4 text-sm text-chalk/70">
              Je trainer kan je trainingen, progressie en check-ins bekijken en feedback geven.
            </p>
            <ConfirmAction
              variant="destructive"
              size="sm"
              action={leaveTrainer}
              pendingLabel="Ontkoppelen…"
              question={{
                title: `Ontkoppelen van ${trainerName ?? "je trainer"}?`,
                description: "Je trainer ziet je trainingen dan niet meer. Opnieuw koppelen kan met de uitnodigingscode.",
                confirmLabel: "Ontkoppelen",
              }}
            >
              Ontkoppelen
            </ConfirmAction>
          </>
        ) : (
          <JoinTrainerForm />
        )}
      </SettingsGroup>

      <SettingsGroup title="Gegevens">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <ButtonLink href="/app/import" variant="secondary">
            <UploadIcon aria-hidden="true" />
            Importeren uit Google Sheets
          </ButtonLink>
          {/* Een gewone <a>: het is een bestand, geen pagina. "download" vraagt de browser het op te slaan. */}
          <a href="/app/export" download className={buttonVariants({ variant: "secondary" })}>
            <DownloadIcon aria-hidden="true" />
            Exporteren naar Excel
          </a>
        </div>
      </SettingsGroup>
      <SettingsGroup title="iPhone-widget">
        <p className="mb-4 text-chalk/70">Je week op je beginscherm of toegangsscherm.</p>
        <ButtonLink href="/app/widget" variant="secondary">
          <SmartphoneIcon aria-hidden="true" />
          Widget instellen
        </ButtonLink>
      </SettingsGroup>
    </SettingsPage>
  );
}
