// Server Component: uitleg en voorbeeld van de iPhone-widget, gedeeld door
// /app/widget (sporter) en /trainer/widget (trainer).
import type { CSSProperties } from "react";
import type { Profile } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { getPhoneWidget } from "@/lib/widget-data";
import type { PhoneWidget } from "@/lib/widgets";
import { Card, PageHeader, Section } from "@/components/ui/layout";
import { ActivityRings, ringText } from "@/components/ui/activity-rings";
import { CopyScript } from "./copy-script";

export async function PhoneWidgetPage({ profile }: { profile: Profile }) {
  const data = await getPhoneWidget(profile);
  const { url, key } = getSupabaseEnv();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="iPhone-widget" description="Zie op je beginscherm of je ringen al vol zijn, zonder de app te openen." />

      <Section title="Zo ziet het er ongeveer uit">
        <div className="flex flex-wrap gap-4">
          <Preview data={data} />
          <Preview data={data} wide />
        </div>
      </Section>

      <Section title="Instellen op je iPhone">
        <Card>
          <ol className="flex list-decimal flex-col gap-4 pl-5 marker:font-bold">
            <li>
              Installeer de gratis app{" "}
              <a href="https://apps.apple.com/app/scriptable/id1405459188" className="font-semibold underline underline-offset-4">
                Scriptable
              </a>
              . Een website mag zelf geen widget maken; Scriptable toont er een voor je.
            </li>
            <li>
              Open deze pagina op je iPhone en kopieer het script.
              <CopyScript supabaseUrl={url} supabaseKey={key} />
            </li>
            <li>Open Scriptable, tik op +, plak het script en noem het Liftlog.</li>
            <li>Voer het één keer uit (▶) en log in met je Liftlog-account. Je wachtwoord wordt niet bewaard.</li>
            <li>Houd je beginscherm ingedrukt, voeg een Scriptable-widget toe (klein of middelgroot), houd die ingedrukt en kies bij Script voor Liftlog.</li>
          </ol>
        </Card>
        <p className="mt-3 text-sm text-chalk/60">
          Ook voor je toegangsscherm. iOS kiest zelf wanneer een widget ververst, meestal om het halfuur of trager. Uitloggen doe je door het script opnieuw uit te voeren.
        </p>
      </Section>
    </div>
  );
}

/**
 * Voorbeeld met je eigen cijfers. De iPhone-widget is altijd donker, dus zetten we hier
 * de donkere tekstkleuren, ook in light mode.
 */
const DARK = {
  "--color-chalk": "#ffffff",
  "--color-move-text": "#ff375f",
  "--color-exercise-text": "#92e82a",
  "--color-stand-text": "#1eeaef",
} as CSSProperties;

function Preview({ data, wide = false }: { data: PhoneWidget; wide?: boolean }) {
  const colors = ["text-move-text", "text-exercise-text", "text-stand-text"];
  const values = data.rings.map((ring, index) => (
    <p key={ring.id} className="truncate text-xs leading-snug text-chalk/70">
      <span className={cn("text-sm font-bold tabular-nums", colors[index])}>{ringText(ring)}</span> {ring.label}
    </p>
  ));
  return (
    <div style={DARK} className={cn("flex h-40 overflow-hidden rounded-3xl bg-[#1c1c1e] p-4 text-chalk", wide ? "w-full max-w-84 items-center gap-4" : "w-40 flex-col justify-between")}>
      <ActivityRings rings={data.rings} className={wide ? "size-30" : "size-17"} />
      <div className="min-w-0">
        {wide && <p className="truncate text-sm font-semibold">{data.title}</p>}
        {values}
        {wide &&
          data.lines.slice(0, 2).map((line, index) => (
            <p key={index} className="truncate text-xs text-chalk/70">
              {line.text} · {line.detail}
            </p>
          ))}
      </div>
    </div>
  );
}
