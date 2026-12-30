// Server Component: uitleg en voorbeeld van de iPhone-widget, gedeeld door
// /app/widget (sporter) en /trainer/widget (trainer).
import type { Profile } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { getPhoneWidget } from "@/lib/widget-data";
import type { PhoneWidget } from "@/lib/widgets";
import { Card, PageHeader, Section } from "@/components/ui/layout";
import { Bar } from "./widget-grid";
import { CopyScript } from "./copy-script";

export async function PhoneWidgetPage({ profile }: { profile: Profile }) {
  const data = await getPhoneWidget(profile);
  const { url, key } = getSupabaseEnv();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="iPhone-widget" description="Zie op je beginscherm hoe je week ervoor staat, zonder de app te openen." />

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

/** Voorbeeld met je eigen cijfers, in de verhouding van een kleine of middelgrote iOS-widget. */
function Preview({ data, wide = false }: { data: PhoneWidget; wide?: boolean }) {
  return (
    <div className={cn("flex h-40 gap-4 overflow-hidden rounded-3xl bg-card p-4", wide ? "w-full max-w-84" : "w-40")}>
      <div className="flex w-32 shrink-0 flex-col">
        <p className="text-xs font-bold tracking-widest text-primary">LIFTLOG</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">
          {data.value}
          {data.total > 0 && <span className="text-xl text-chalk/60">/{data.total}</span>}
        </p>
        <p className="line-clamp-2 text-xs text-chalk/60">{data.label}</p>
        <div className="mt-auto">
          <Bar value={data.value} total={data.total} />
          {!wide && <p className="truncate text-xs font-semibold">{data.title}</p>}
        </div>
      </div>
      {wide && (
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate text-sm font-semibold">{data.title}</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {data.lines.map((line, index) => (
              <li key={index}>
                <span className="block truncate">{line.text}</span>
                <span className="block truncate text-[0.6875rem] text-chalk/60">{line.detail}</span>
              </li>
            )).slice(0, 3)}
          </ul>
        </div>
      )}
    </div>
  );
}
