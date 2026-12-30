"use client";
// Client Component: de authenticator instellen of uitzetten. De QR-code staat enkel
// even in de state van deze pagina; ververs je, dan begin je opnieuw met een nieuwe sleutel.
import { useState, useSyncExternalStore, useTransition } from "react";
import Image from "next/image";
import { KeyRoundIcon, ShieldCheckIcon } from "lucide-react";
import { confirmTwoFactor, startTwoFactor, stopTwoFactor, type Enrollment } from "@/app/(auth)/two-factor-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form";
import { applePasswordsUrl } from "@/lib/two-factor";
import { CodeForm } from "./code-form";

/** iPhone of iPad? Een iPad noemt zich "Macintosh", maar heeft als enige een aanraakscherm. */
const isIphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
// Het toestel verandert niet terwijl de pagina open is: er valt niets te volgen.
const noSubscription = () => () => {};

export function TwoFactor({ enabled }: { enabled: boolean }) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, startStarting] = useTransition();
  // De server kent je toestel niet: die rendert de gewone versie, de browser past ze aan.
  const iphone = useSyncExternalStore(noSubscription, isIphone, () => false);
  // Net aangezet (of uitgezet): de QR-code van daarnet is dan niet meer nodig.
  const [wasEnabled, setWasEnabled] = useState(enabled);
  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);
    setEnrollment(null);
  }

  if (enabled) {
    return (
      <>
        <p className="flex items-center gap-2 font-semibold">
          <ShieldCheckIcon aria-hidden="true" className="size-5 text-primary" />
          Authenticator staat aan
        </p>
        <p className="mt-1 text-sm text-chalk/70">Bij het inloggen vragen we na je wachtwoord ook een code uit je app.</p>
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-chalk/70 underline underline-offset-4">Uitzetten</summary>
          <div className="mt-2 max-w-xs">
            <CodeForm key="uit" action={stopTwoFactor} submitLabel="Authenticator uitzetten" />
          </div>
        </details>
      </>
    );
  }

  if (!enrollment) {
    return (
      <>
        <p className="mb-4 text-chalk/70">
          {iphone
            ? "Extra slot op je account: na je wachtwoord vraagt Liftlog een code. Je iPhone bewaart die en vult ze zelf in."
            : "Extra slot op je account: na je wachtwoord vul je een code in uit een app zoals Wachtwoorden (iPhone), Google Authenticator of 1Password."}
        </p>
        <FormMessage state={error ? { error } : null} />
        <Button
          variant={iphone ? "default" : "secondary"}
          disabled={isStarting}
          onClick={() =>
            startStarting(async () => {
              const result = await startTwoFactor();
              setError(result.error ?? null);
              setEnrollment(result.enrollment ?? null);
              // Op iPhone meteen door naar Wachtwoorden: dat scheelt een tik.
              if (iphone && result.enrollment) window.location.href = applePasswordsUrl(result.enrollment.uri, window.location.hostname);
            })
          }
        >
          <ShieldCheckIcon aria-hidden="true" />
          {isStarting ? "Even geduld…" : iphone ? "Bewaar in Apple Wachtwoorden" : "Authenticator instellen"}
        </Button>
      </>
    );
  }

  const secret = <p className="mt-2 rounded-lg bg-tint/10 p-3 font-mono text-sm break-all select-all">{enrollment.secret}</p>;
  const confirm = (
    <div className="max-w-xs">
      <CodeForm key="aan" action={confirmTwoFactor} submitLabel="Aanzetten" hidden={{ factorId: enrollment.factorId }} autoSubmit />
    </div>
  );

  if (iphone) {
    return (
      <ol className="flex list-decimal flex-col gap-5 pl-5">
        <li>
          <p className="mb-3">Kies in Wachtwoorden je Liftlog-account. Ging de app niet vanzelf open?</p>
          <a href={applePasswordsUrl(enrollment.uri, window.location.hostname)} className={buttonVariants({ variant: "secondary" })}>
            <KeyRoundIcon aria-hidden="true" />
            Open Wachtwoorden
          </a>
        </li>
        <li>
          <p className="mb-3">Kom terug en tik in het veld. Je iPhone stelt de code voor boven het toetsenbord.</p>
          {confirm}
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm text-chalk/70 underline underline-offset-4">Andere app? Toon de sleutel</summary>
            {secret}
          </details>
        </li>
      </ol>
    );
  }

  return (
    <ol className="flex list-decimal flex-col gap-5 pl-5">
      <li>
        <p>Scan de QR-code met je authenticator-app. Zit je op je gsm? Open de app dan met de knop.</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {/* Altijd zwart op wit, ook in dark mode: anders kan een camera de code niet lezen. */}
          <Image src={enrollment.qr} alt="QR-code voor je authenticator-app" width={176} height={176} unoptimized className="rounded-lg bg-[#fff] p-2" />
          <a href={enrollment.uri} className={buttonVariants({ variant: "secondary" })}>
            Open in mijn app
          </a>
        </div>
      </li>
      <li>
        <p>Bewaar deze sleutel op een veilige plek. Raak je je gsm kwijt, dan zet je er je codes mee terug.</p>
        {secret}
      </li>
      <li>
        <p className="mb-3">Vul de code in die je app nu toont.</p>
        {confirm}
      </li>
    </ol>
  );
}
