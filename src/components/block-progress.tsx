// Server Component: waar zit je in het blok? Elke week met haar RPE, de week
// van vandaag ingekleurd. Gebruikt op het schema (sporter) en bij de
// cliënt (trainer).
import { blockRpe, formatRpeTarget } from "@/lib/program";
import { cn } from "@/lib/cn";
import type { ActiveAssignment } from "@/lib/types";

export function BlockProgress({ assignment }: { assignment: ActiveAssignment }) {
  const { block, program } = assignment;
  if (!block) return null;
  const settings = { block_weeks: Number(program.block_weeks), rpe_start: Number(program.rpe_start), rpe_end: Number(program.rpe_end) };
  return (
    <section aria-label="Blokopbouw" className="mb-6 rounded-xl bg-card p-4">
      <p className="font-semibold">
        {block.finished ? (
          <>Blok voltooid · vraag je trainer om een nieuw schema</>
        ) : (
          <>
            Week {block.week} van {block.weeks} · deze week <span>RPE {formatRpeTarget(block.rpe)}</span>
          </>
        )}
      </p>
      <ol className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${block.weeks}, minmax(0, 1fr))` }}>
        {Array.from({ length: block.weeks }, (_, i) => i + 1).map((week) => {
          const current = week === block.week && !block.finished;
          return (
            <li
              key={week}
              aria-current={current ? "step" : undefined}
              className={cn(
                "rounded-lg px-1 py-2 text-center text-sm tabular-nums",
                current ? "bg-primary font-semibold text-on-primary" : week < block.week || block.finished ? "bg-chalk/5 text-chalk/60" : "bg-chalk/10",
              )}
            >
              <span className="block text-xs">W{week}</span>
              RPE {formatRpeTarget(blockRpe(settings, week) ?? 0)}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
