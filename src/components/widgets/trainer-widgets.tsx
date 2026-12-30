// Server Component: de widgets van de trainer, allemaal uit één samenvatting.
import Link from "next/link";
import { ActivityRings, RingLegend } from "@/components/ui/activity-rings";
import { trainerRings, trainerSummary, type ClientWeek } from "@/lib/widgets";
import { Widget, WidgetGrid } from "./widget-grid";

/** "Noor, Milan en nog 2" */
function names(clients: { name: string }[]) {
  const first = clients.slice(0, 2).map((client) => client.name.split(" ")[0]);
  return clients.length > 2 ? `${first.join(", ")} en nog ${clients.length - 2}` : first.join(" en ");
}

export function TrainerWidgets({ clients, today }: { clients: ClientWeek[]; today: string }) {
  const summary = trainerSummary(clients, today);
  const rings = trainerRings(summary, clients.length);
  const trained = summary.today.filter((client) => client.done);
  const waiting = summary.today.filter((client) => !client.done);
  const [first] = summary.attention;
  return (
    <WidgetGrid
      role="trainer"
      render={{
        ringen: () => (
          <Link href="/trainer/opvolging" className="flex h-full items-center justify-between gap-4 rounded-2xl bg-card p-4 transition hover:bg-card-hover active:scale-[0.98] sm:p-5">
            <RingLegend rings={rings} />
            <ActivityRings rings={rings} className="size-40" />
          </Link>
        ),
        vandaag: () => (
          <Widget label="Vandaag getraind" href="/trainer/opvolging?weergave=dag" value={`${trained.length}/${summary.today.length}`}>
            {summary.today.length === 0 ? "Niemand gepland" : waiting.length > 0 ? `Nog te doen: ${names(waiting)}` : "✓ Iedereen klaar"}
          </Widget>
        ),
        aandacht: () => (
          <Widget label="Aandacht nodig" href={summary.attention.length === 1 ? `/trainer/clients/${first.id}` : "/trainer/opvolging"} value={summary.attention.length}>
            {summary.attention.length === 0 ? "✓ Alles in orde" : summary.attention.length === 1 ? `▲ ${first.name}: ${first.reason}` : `▲ ${names(summary.attention)}`}
          </Widget>
        ),
      }}
    />
  );
}
