// Server Component: de instellingen van de trainer. Naam en e-mailadres zijn hier
// alleen-lezen: er bestaat (nog) geen Server Action om een trainersnaam aan te passen.
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ReadOnly, SettingsGroup, SettingsPage } from "@/components/settings/settings";
import { SmartphoneIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { InviteCode } from "../invite-code";

export const metadata: Metadata = { title: "Instellingen" };

export default async function TrainerSettingsPage() {
  const trainer = await requireRole("trainer");
  return (
    <SettingsPage
      profile={
        <dl className="grid gap-4 sm:grid-cols-2">
          <ReadOnly label="Naam" value={trainer.full_name} />
          <ReadOnly label="E-mailadres" value={trainer.email} />
        </dl>
      }
    >
      <SettingsGroup title="Uitnodigingscode">
        <InviteCode code={trainer.invite_code ?? "------"} />
      </SettingsGroup>
      <SettingsGroup title="iPhone-widget">
        <p className="mb-4 text-chalk/70">Je week op je beginscherm of toegangsscherm.</p>
        <ButtonLink href="/trainer/widget" variant="secondary">
          <SmartphoneIcon aria-hidden="true" />
          Widget instellen
        </ButtonLink>
      </SettingsGroup>
    </SettingsPage>
  );
}
