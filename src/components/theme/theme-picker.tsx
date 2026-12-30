"use client";
// Client Component: licht, donker of je systeem volgen. Je keuze staat in
// localStorage (enkel op dit toestel). Het thema zelf zit volledig in CSS
// (globals.css); deze keuze zet of wist alleen data-theme op <html>.
import { useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { SEGMENT, SEGMENTS } from "@/components/ui/segments";
import { cn } from "@/lib/cn";
import { THEME_KEY, type Theme } from "./theme";

type Choice = Theme | "system";

const OPTIONS = [
  { value: "light", label: "Licht", icon: SunIcon },
  { value: "dark", label: "Donker", icon: MoonIcon },
  { value: "system", label: "Systeem", icon: MonitorIcon },
] as const;

const listeners = new Set<() => void>();
function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/** Geen data-theme op <html> betekent: het systeem volgen (zie theme.ts). */
function currentChoice(): Choice {
  const chosen = document.documentElement.dataset.theme;
  return chosen === "light" || chosen === "dark" ? chosen : "system";
}

function choose(choice: Choice) {
  if (choice === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choice;
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Geen opslag (privévenster): het thema geldt dan enkel tot je herlaadt.
  }
  listeners.forEach((listener) => listener());
}

export function ThemePicker() {
  // De server kent je keuze niet (null): dan is er nog niets aangeduid, zodat de
  // HTML van server en browser overeenkomt (geen hydration-fout).
  const choice = useSyncExternalStore(subscribe, currentChoice, () => null);
  return (
    <fieldset>
      <legend className="label">Thema</legend>
      <div className={cn(SEGMENTS, "grid-cols-3")}>
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <label key={value} className={SEGMENT}>
            <input type="radio" name="theme" value={value} checked={choice === value} onChange={() => choose(value)} className="sr-only" />
            <Icon aria-hidden="true" className="size-5" />
            {label}
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm text-chalk/60">Je keuze geldt enkel op dit toestel.</p>
    </fieldset>
  );
}
