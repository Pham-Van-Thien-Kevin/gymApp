// Server Component: detail van één training. notFound() toont de 404-pagina
// als de training niet bestaat óf als RLS ze verbergt (andermans training).
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getAdjacentWorkouts, getCurrentBlockTab, getPreviousPerformances, getWorkoutDetail } from "@/lib/data";
import { isUuid } from "@/lib/parse";
import { isExpiredBlock } from "@/lib/blocks";
import { ButtonLink } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/layout";
import { WorkoutDetail } from "@/components/workout-detail";
import { WorkoutPager } from "@/components/workout-pager";
import { DeleteWorkoutButton } from "./delete-workout-button";

export default async function WorkoutPage({ params, searchParams }: PageProps<"/app/history/[id]">) {
  const profile = await requireRole("member");
  const { id } = await params;
  const { saved } = await searchParams;
  if (!isUuid(id)) notFound();

  const [workout, current] = await Promise.all([getWorkoutDetail(id), getCurrentBlockTab(profile.id)]);
  if (!workout) notFound();
  const expired = isExpiredBlock(workout.import_batch?.sheet_tab, current);
  // Vergelijken met de vorige keer heeft enkel zin voor een gedane training.
  const exerciseIds = workout.workout_exercises.flatMap((we) => (we.exercise ? [we.exercise.id] : []));
  const [previous, adjacent] = await Promise.all([
    workout.status === "completed" ? getPreviousPerformances(profile.id, exerciseIds, workout.date, workout.id) : Promise.resolve({}),
    getAdjacentWorkouts(profile.id, workout),
  ]);

  return (
    <>
      <Link href="/app/history" className="mb-2 inline-flex min-h-11 items-center text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
        ← Historiek
      </Link>
      <PageHeader
        title={workout.title ?? "Training"}
        actions={
          <>
            {workout.status === "planned" && !expired && (
              <ButtonLink href={`/app/log?gepland=${workout.id}`} size="sm">
                Afwerken
              </ButtonLink>
            )}
            <DeleteWorkoutButton workoutId={workout.id} title={workout.title ?? "Training"} />
          </>
        }
      />
      {saved && (
        <div className="mb-6">
          <FormMessage
            state={{ success: profile.trainer_id ? "Training opgeslagen en naar je coach gestuurd. Sterk werk!" : "Training opgeslagen. Sterk werk!" }}
          />
        </div>
      )}
      <WorkoutDetail workout={workout} expired={expired} previous={previous} />
      <WorkoutPager older={adjacent.older} newer={adjacent.newer} hrefBase="/app/history" />
    </>
  );
}
