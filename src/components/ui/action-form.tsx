"use client";
// Client Component: een <form> die een Server Action uitvoert en het resultaat
// (succes of fout) toont. De velden (children) mogen gewoon in een Server
// Component staan; enkel deze wrapper draait in de browser.
import { useActionState, useRef, useState, type ReactNode } from "react";
import { FormMessage, type ActionState } from "./form";
import { ConfirmDialog } from "./confirm-dialog";
import { cn } from "@/lib/cn";

type ServerAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  className,
  confirm,
}: {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  /** Vraag eerst bevestiging, bv. bij verwijderen. */
  confirm?: { title: string; description?: string; confirmLabel: string };
}) {
  const [state, formAction] = useActionState(action, null);
  const [asking, setAsking] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  // Een ref en geen state: we lezen hem meteen in onSubmit, zonder opnieuw te renderen.
  const confirmed = useRef(false);

  return (
    <>
      <form
        ref={formRef}
        action={formAction}
        className={cn("flex flex-col gap-3", className)}
        onSubmit={(event) => {
          // Eerste keer: tegenhouden en de vraag tonen. Na "ja" versturen we opnieuw.
          if (confirm && !confirmed.current) {
            event.preventDefault();
            setAsking(true);
          }
          confirmed.current = false;
        }}
      >
        {children}
        <FormMessage state={state} />
      </form>
      {confirm && (
        <ConfirmDialog
          {...confirm}
          open={asking}
          onOpenChange={setAsking}
          onConfirm={() => {
            confirmed.current = true;
            formRef.current?.requestSubmit();
          }}
        />
      )}
    </>
  );
}
