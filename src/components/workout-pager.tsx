// Server Component: naar de vorige of volgende training springen zonder terug
// naar de lijst te moeten. Grote tikvlakken, ook bruikbaar met één duim.
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import type { AdjacentWorkout } from "@/lib/types";

export function WorkoutPager({
  older,
  newer,
  hrefBase,
}: {
  older: AdjacentWorkout | null;
  newer: AdjacentWorkout | null;
  hrefBase: string;
}) {
  if (!older && !newer) return null;
  return (
    <nav aria-label="Andere trainingen" className="mt-10 grid grid-cols-2 gap-3 border-t border-chalk/15 pt-6">
      {older ? <PagerLink workout={older} href={`${hrefBase}/${older.id}`} direction="older" /> : <span />}
      {newer ? <PagerLink workout={newer} href={`${hrefBase}/${newer.id}`} direction="newer" /> : <span />}
    </nav>
  );
}

function PagerLink({ workout, href, direction }: { workout: AdjacentWorkout; href: string; direction: "older" | "newer" }) {
  const older = direction === "older";
  return (
    <Link
      href={href}
      rel={older ? "prev" : "next"}
      className={
        "flex min-h-16 min-w-0 flex-col justify-center rounded-xl border border-chalk/15 px-4 py-3 hover:border-chalk/40 hover:bg-chalk/5 " +
        (older ? "items-start text-left" : "items-end text-right")
      }
    >
      <span className="text-sm text-chalk/60">{older ? "← Vorige training" : "Volgende training →"}</span>
      <span className="w-full truncate font-semibold">{workout.title ?? "Training"}</span>
      <span className="text-sm text-chalk/60 tabular-nums">{formatDate(workout.date)}</span>
    </Link>
  );
}
