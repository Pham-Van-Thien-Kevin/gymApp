// Vraagt eerst bevestiging voordat de Server Action de training echt verwijdert.
// Geen "use client" nodig: ConfirmAction is zelf een Client Component.
import { ConfirmAction } from "@/components/ui/confirm-dialog";
import { deleteWorkout } from "../actions";

export function DeleteWorkoutButton({ workoutId, title }: { workoutId: string; title: string }) {
  return (
    <ConfirmAction
      variant="destructive"
      size="sm"
      action={deleteWorkout.bind(null, workoutId)}
      pendingLabel="Verwijderen…"
      question={{
        title: `${title} verwijderen?`,
        description: "De training en al haar sets verdwijnen definitief.",
        confirmLabel: "Verwijderen",
      }}
    >
      Verwijderen
    </ConfirmAction>
  );
}
