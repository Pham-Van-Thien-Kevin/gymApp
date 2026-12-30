// Server Component: je weekdoelen als halterschijf. Drie bogen, open onderaan. Bij een
// klein doel is een boog verdeeld in vakjes: vier trainingen = vier vakjes.
import { CalendarCheckIcon, ClipboardCheckIcon, DumbbellIcon, ListChecksIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { ringArcs, type Arc, type RingValue } from "@/lib/widgets";

/** Straal en kleur per plaats, van buiten naar binnen. */
const RINGS = [
  { radius: 42, stroke: "stroke-primary", text: "text-primary" },
  { radius: 30, stroke: "stroke-glow", text: "text-glow" },
  { radius: 18, stroke: "stroke-mint", text: "text-mint" },
];
const ICONS = { trainingen: DumbbellIcon, sets: ListChecksIcon, vandaag: CalendarCheckIcon, checkin: ClipboardCheckIcon };

/** Het punt op de cirkel bij een hoek. 0° ligt links onderaan, waar de boog begint. */
function pointAt(radius: number, degrees: number) {
  const angle = ((degrees + 135) * Math.PI) / 180;
  // Afronden: anders kunnen server en browser een ander laatste cijfer krijgen.
  return `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;
}

/** SVG-pad van een boog: M = ga naar het begin, A = trek een cirkelboog naar het einde. */
const arcPath = (radius: number, { from, to }: Arc) => `M ${pointAt(radius, from)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${pointAt(radius, to)}`;

/** Enkel de tekening (aria-hidden): zet er altijd RingLegend of tekst bij. */
export function PlateRings({ rings, className }: { rings: RingValue[]; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" strokeWidth={9} className={cn("size-32 shrink-0", className)}>
      {rings.map((ring, index) => {
        const { radius, stroke } = RINGS[index];
        const { track, fill } = ringArcs(ring, radius);
        return (
          <g key={ring.id} className={stroke}>
            {track.map((arc) => (
              <path key={arc.from} d={arcPath(radius, arc)} className="opacity-20" />
            ))}
            {fill.map((arc) => (
              <path key={arc.from} d={arcPath(radius, arc)} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** "Trainingen 2/4": het cijfer in de kleur van zijn boog, met naam en icoon (nooit enkel kleur). */
export function RingLegend({ rings }: { rings: RingValue[] }) {
  return (
    <dl className="flex min-w-0 flex-col gap-2">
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
