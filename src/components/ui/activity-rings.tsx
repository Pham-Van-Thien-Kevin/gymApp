// Server Component: drie ringen in elkaar, in de stijl van Apple's activiteitsringen.
// Van buiten naar binnen. Een ring is vol als je je doel van deze week haalt.
import { useId } from "react";
import { CalendarCheckIcon, ClipboardCheckIcon, DumbbellIcon, ListChecksIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { ringFraction, type RingValue } from "@/lib/widgets";

/** Kleur en straal per plaats. De kleurnamen komen van Apple: Move, Exercise en Stand. */
const RINGS = [
  { radius: 43, from: "var(--color-move)", to: "var(--color-move-end)", text: "text-move-text" },
  { radius: 31, from: "var(--color-exercise)", to: "var(--color-exercise-end)", text: "text-exercise-text" },
  { radius: 19, from: "var(--color-stand)", to: "var(--color-stand-end)", text: "text-stand-text" },
];
const ICONS = { trainingen: DumbbellIcon, sets: ListChecksIcon, vandaag: CalendarCheckIcon, checkin: ClipboardCheckIcon };

/** Enkel de tekening (aria-hidden): zet er altijd RingLegend of tekst bij. */
export function ActivityRings({ rings, className }: { rings: RingValue[]; className?: string }) {
  // Een id moet uniek zijn op de hele pagina, ook als er twee keer ringen staan.
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("size-32 shrink-0", className)}>
      {RINGS.map(({ radius, from, to }, index) => {
        const ring = rings[index];
        if (!ring) return null;
        const percent = ringFraction(ring) * 100;
        const circle = { cx: 50, cy: 50, r: radius, fill: "none", strokeWidth: 11 };
        return (
          <g key={ring.id}>
            <linearGradient id={`${id}-${index}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={from} />
              <stop offset="100%" stopColor={to} />
            </linearGradient>
            {/* Het spoor: dezelfde kleur, maar zacht. Zo zie je hoeveel er nog rest. */}
            <circle {...circle} stroke={from} className="opacity-20" />
            {percent > 0 && (
              <circle
                {...circle}
                stroke={`url(#${id}-${index})`}
                strokeLinecap="round"
                // De omtrek telt als 100, dus een streepje van 40 vult 40%. Draaien: starten bovenaan.
                pathLength={100}
                strokeDasharray={`${percent} 100`}
                transform="rotate(-90 50 50)"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** "Trainingen 2/4": de cijfers in de kleur van hun ring, met naam en icoon (nooit enkel kleur). */
export function RingLegend({ rings, className }: { rings: RingValue[]; className?: string }) {
  return (
    <dl className={cn("flex min-w-0 flex-col gap-2", className)}>
      {rings.map((ring, index) => {
        const Icon = ICONS[ring.id];
        return (
          <div key={ring.id}>
            <dt className="flex items-center gap-1.5 text-sm text-chalk/80">
              <Icon aria-hidden="true" className="size-4" />
              {ring.label}
            </dt>
            <dd className={cn("text-2xl leading-tight font-bold tabular-nums", RINGS[index].text)}>{ringText(ring)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Zonder doel (total 0) enkel het aantal. */
export const ringText = ({ value, total }: RingValue) => (total > 0 ? `${value}/${total}` : String(value));
