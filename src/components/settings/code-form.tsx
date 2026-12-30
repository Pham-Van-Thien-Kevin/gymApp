"use client";
// Client Component: één veld voor de 6 cijfers uit je authenticator-app. Gebruikt bij
// het inloggen, het instellen en het uitzetten; enkel de Server Action verschilt.
import { useActionState } from "react";
import { Field, FormMessage, type ActionState } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

export function CodeForm({
  action,
  submitLabel,
  hidden = {},
  autoFocus,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  /** Extra waarden die mee verstuurd worden, zoals waar je na het inloggen heen wil. */
  hidden?: Record<string, string>;
  autoFocus?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {/* "one-time-code": iPhone en wachtwoordbeheerders bieden de code dan zelf aan. */}
      <Field label="Code van 6 cijfers" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus={autoFocus} />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Controleren…">{submitLabel}</SubmitButton>
    </form>
  );
}
