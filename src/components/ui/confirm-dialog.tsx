"use client";
// Client Component: een bevestigingsvraag in de stijl van de app, in plaats van
// window.confirm(). Gebouwd op de AlertDialog van shadcn/ui: die houdt de focus
// in het venster, sluit met Esc en geeft de focus daarna terug aan de knop.
import { useState, useTransition, type ComponentProps, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./alert-dialog";
import { Button } from "./button";

type Question = {
  /** De vraag, met de naam erbij: "Dag 1 verwijderen?" */
  title: string;
  /** Wat er precies gebeurt, en wat niet. */
  description?: string;
  /** Tekst op de knop die het echt doet: "Verwijderen", niet "OK". */
  confirmLabel: string;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel,
}: Question & { open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuleren</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Een knop die eerst bevestiging vraagt en dan een Server Action uitvoert.
 * Een Server Component mag `action` meegeven (ook met .bind()): Next.js stuurt
 * enkel een verwijzing naar de browser, de code zelf blijft op de server.
 */
export function ConfirmAction({
  action,
  question,
  pendingLabel,
  children,
  ...button
}: { action: () => Promise<unknown>; question: Question; pendingLabel?: ReactNode; children: ReactNode } & Omit<
  ComponentProps<typeof Button>,
  "onClick" | "children"
>) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  return (
    <>
      <Button {...button} disabled={isPending} onClick={() => setOpen(true)}>
        {isPending && pendingLabel ? pendingLabel : children}
      </Button>
      <ConfirmDialog
        {...question}
        open={open}
        onOpenChange={setOpen}
        onConfirm={() =>
          startTransition(async () => {
            await action();
          })
        }
      />
    </>
  );
}
