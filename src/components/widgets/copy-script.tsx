"use client";
// Client Component: haalt het widgetscript op (public/liftlog-widget.js), vult de
// adressen van deze app in en kopieert het naar het klembord.
import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Een iPhone kan niet aan "localhost" van je computer: dan werkt enkel de online versie. */
const isLocal = (url: string) => /\/\/(localhost|127\.0\.0\.1)/.test(url);

export function CopyScript({ supabaseUrl, supabaseKey }: { supabaseUrl: string; supabaseKey: string }) {
  const [script, setScript] = useState<string | null>(null);
  const [status, setStatus] = useState<"klaar" | "gekopieerd" | "fout">("klaar");
  const [local, setLocal] = useState(false);

  // Vooraf ophalen en niet pas bij de klik: Safari laat kopiëren enkel toe meteen na een tik.
  useEffect(() => {
    fetch("/liftlog-widget.js")
      .then((response) => (response.ok ? response.text() : Promise.reject()))
      .then((text) => {
        const app = window.location.origin;
        setLocal(isLocal(app) || isLocal(supabaseUrl));
        setScript(text.replace("__APP_URL__", app).replace("__SUPABASE_URL__", supabaseUrl).replace("__SUPABASE_KEY__", supabaseKey));
      })
      .catch(() => setStatus("fout"));
  }, [supabaseUrl, supabaseKey]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(script ?? "");
      setStatus("gekopieerd");
      setTimeout(() => setStatus("klaar"), 2000);
    } catch {
      setStatus("fout");
    }
  }

  return (
    <div className="mt-3">
      <Button onClick={copy} disabled={script === null}>
        {status === "gekopieerd" ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
        <span aria-live="polite">{status === "gekopieerd" ? "Gekopieerd" : "Script kopiëren"}</span>
      </Button>
      {status === "fout" && (
        <p role="alert" className="mt-2 text-sm text-danger">
          Kopiëren lukte niet. Vernieuw de pagina en probeer opnieuw.
        </p>
      )}
      {local && <p className="mt-2 text-sm text-chalk/70">▲ Je bekijkt de lokale versie. Je iPhone kan daar niet aan: kopieer het script vanop de online versie van Liftlog.</p>}
      {script && (
        <details className="mt-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center underline underline-offset-4">Script bekijken</summary>
          <pre className="max-h-80 overflow-auto rounded-lg bg-tint/10 p-3 text-xs">{script}</pre>
        </details>
      )}
    </div>
  );
}
