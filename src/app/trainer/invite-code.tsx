"use client";
// Client Component: kopiëren naar het klembord (navigator.clipboard) kan enkel
// in de browser. Staat bij Instellingen, en op /trainer zolang je geen cliënten hebt.
import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-dialog";
import { regenerateInviteCode } from "./actions";

export function InviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-mono text-3xl font-bold tracking-[0.2em]">{code}</p>
        <p className="mt-1 text-sm text-chalk/60">Cliënten vullen deze code in bij registratie of bij hun Instellingen.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Gekopieerd" : "Kopiëren"}</span>
        </Button>
        <ConfirmAction
          variant="ghost"
          size="sm"
          action={regenerateInviteCode}
          pendingLabel="Vernieuwen…"
          question={{
            title: "Nieuwe uitnodigingscode maken?",
            description: `De code ${code} werkt dan niet meer. Cliënten die al gekoppeld zijn, blijven gekoppeld.`,
            confirmLabel: "Vernieuwen",
          }}
        >
          Vernieuwen
        </ConfirmAction>
      </div>
    </div>
  );
}
