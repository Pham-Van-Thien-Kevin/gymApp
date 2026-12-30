// De afronding van de logger: verschijnt als alle sets afgevinkt zijn. Geen state;
// de confetti is pure CSS (zie .confetti in globals.css) en staat uit als je op je
// toestel "minder beweging" koos.
import type { CSSProperties, ReactNode } from "react";
import { formatNumber } from "@/lib/stats";

const PIECES = Array.from({ length: 24 }, (_, i) => i);

export function FinishCard({ sets, volume, records, hasTrainer, children }: { sets: number; volume: number; records: number; hasTrainer?: boolean; children: ReactNode }) {
  return (
    <div className="animate-rise relative overflow-hidden rounded-2xl bg-linear-to-br from-primary to-glow p-5 text-on-primary">
      <div aria-hidden="true">
        {PIECES.map((i) => (
          // Vaste formules in plaats van Math.random(): renderen moet elke keer hetzelfde geven.
          <span key={i} className="confetti" style={{ "--x": `${(i * 37) % 100}%`, "--delay": `${(i % 8) * 90}ms`, "--turn": `${(i * 83) % 360}deg` } as CSSProperties} />
        ))}
      </div>
      <div role="status" className="relative">
        <p className="text-2xl font-bold tracking-tight">Alles voltooid!</p>
        <p className="mt-1">{hasTrainer ? "Stuur je training naar je coach: die krijgt meteen een melding." : "Sla je training op."}</p>
      </div>
      <dl className="relative my-5 grid grid-cols-3 gap-2">
        <Fact label="Sets" value={String(sets)} />
        <Fact label="Volume" value={`${formatNumber(volume, 0)} kg`} />
        <Fact label="Records" value={String(records)} />
      </dl>
      <div className="relative">{children}</div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
