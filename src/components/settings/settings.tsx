// Server Components: de vaste opbouw van een instellingenpagina, gedeeld door
// /app/instellingen (sporter) en /trainer/instellingen (trainer).
import type { ReactNode } from "react";
import { LogOutIcon } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { ThemePicker } from "@/components/theme/theme-picker";
import { Card, PageHeader, Section } from "@/components/ui/layout";
import { SubmitButton } from "@/components/ui/submit-button";

/** Titel bovenaan, dan Profiel, Weergave, de blokken van die rol en Uitloggen onderaan. */
export function SettingsPage({ profile, children }: { profile: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Instellingen" />
      <SettingsGroup title="Profiel">{profile}</SettingsGroup>
      <SettingsGroup title="Weergave">
        <ThemePicker />
      </SettingsGroup>
      {children}
      <form action={signOut}>
        <SubmitButton variant="secondary" size="lg" className="w-full" pendingLabel="Uitloggen…">
          <LogOutIcon aria-hidden="true" />
          Uitloggen
        </SubmitButton>
      </form>
    </div>
  );
}

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Section title={title} className="mb-8">
      <Card>{children}</Card>
    </Section>
  );
}

/** Een gegeven dat je hier enkel kan lezen, zoals je e-mailadres. */
export function ReadOnly({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-sm text-chalk/60">{label}</dt>
      <dd className="font-medium break-words">{value || "–"}</dd>
    </div>
  );
}
