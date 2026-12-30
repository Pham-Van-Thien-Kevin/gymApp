// Server Components voor de check-in. De database bewaart AMAZING / NEUTRAAL / BAD
// (zo staat het ook in de sheet en de export); op het scherm tonen we gewone taal.
// Symbolen (▲ ● ▼) en vulling dragen de betekenis, nooit enkel een kleur.
import { SEGMENT, SEGMENTS } from "@/components/ui/segments";
import { cn } from "@/lib/cn";
import { RATINGS, type Rating } from "@/lib/types";

/** "Pijn: Goed" is dubbelzinnig, daarom heeft pijn eigen woorden. */
export type RatingKind = "gevoel" | "pijn";

export const RATING_LABELS: Record<RatingKind, Record<Rating, string>> = {
  gevoel: { AMAZING: "Goed", NEUTRAAL: "Neutraal", BAD: "Slecht" },
  pijn: { AMAZING: "Geen", NEUTRAAL: "Beetje", BAD: "Veel" },
};

const symbols: Record<Rating, string> = { AMAZING: "▲", NEUTRAAL: "●", BAD: "▼" };

export function RatingBadge({ value, label, kind }: { value: Rating | null; label?: string; kind: RatingKind }) {
  if (!value) return <span className="text-chalk/60">–</span>;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold",
        value === "BAD" ? "bg-chalk text-ink" : "bg-chalk/10",
      )}
    >
      {/* ▲ en ▼ zeggen iets over goed of slecht; bij pijn zou "▼ Veel" net verwarren. */}
      {kind === "gevoel" && <span aria-hidden="true">{symbols[value]}</span>}
      {label && <span className="sr-only">{label}: </span>}
      {RATING_LABELS[kind][value]}
    </span>
  );
}

/** Drie radioknoppen als één grote, tikbare balk. Werkt zonder JavaScript. */
export function RatingField({ name, legend, kind, defaultValue }: { name: string; legend: string; kind: RatingKind; defaultValue?: Rating | null }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className={cn(SEGMENTS, "grid-cols-3")}>
        {RATINGS.map((rating) => (
          <label key={rating} className={SEGMENT}>
            {/* value blijft wat de database verwacht; enkel de tekst ernaast is anders. */}
            <input type="radio" name={name} value={rating} defaultChecked={defaultValue === rating} required className="sr-only" />
            {kind === "gevoel" && <span aria-hidden="true">{symbols[rating]}</span>}
            {RATING_LABELS[kind][rating]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
