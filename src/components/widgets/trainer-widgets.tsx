// Server Component: de widgets van de trainer, allemaal uit één samenvatting.
import { trainerSummary, type ClientWeek } from "@/lib/widgets";
import { Bar, Widget, WidgetGrid } from "./widget-grid";

/** "Noor, Milan en nog 2" */
function names(clients: { name: string }[]) {
  const first = clients.slice(0, 2).map((client) => client.name.split(" ")[0]);
  return clients.length > 2 ? `${first.join(", ")} en nog ${clients.length - 2}` : first.join(" en ");
}

export function TrainerWidgets({ clients, today }: { clients: ClientWeek[]; today: string }) {
  const summary = trainerSummary(clients, today);
  const trained = summary.today.filter((client) => client.done);
  const waiting = summary.today.filter((client) => !client.done);
  const [first] = summary.attention;
  return (
    <WidgetGrid
      role="trainer"
      render={{
        vandaag: () => (
          <Widget label="Vandaag getraind" href="/trainer/opvolging?weergave=dag" value={`${trained.length}/${summary.today.length}`}>
            {summary.today.length === 0 ? "Niemand gepland" : waiting.length > 0 ? `Nog te doen: ${names(waiting)}` : "✓ Iedereen klaar"}
          </Widget>
        ),
        week: () => (
          <Widget label="Trainingen deze week" href="/trainer/opvolging?weergave=week" value={`${summary.done}/${summary.total}`}>
            <Bar value={summary.done} total={summary.total} />
            van al je cliënten samen
          </Widget>
        ),
        aandacht: () => (
          <Widget label="Aandacht nodig" href={summary.attention.length === 1 ? `/trainer/clients/${first.id}` : "/trainer/opvolging"} value={summary.attention.length}>
            {summary.attention.length === 0 ? "✓ Alles in orde" : summary.attention.length === 1 ? `▲ ${first.name}: ${first.reason}` : `▲ ${names(summary.attention)}`}
          </Widget>
        ),
        checkins: () => (
          <Widget label="Check-ins deze week" href="/trainer/opvolging?weergave=week" value={`${summary.checkins}/${clients.length}`}>
            {summary.checkins === clients.length ? "✓ Allemaal ingevuld" : `Nog ${clients.length - summary.checkins} in te vullen`}
          </Widget>
        ),
      }}
    />
  );
}
