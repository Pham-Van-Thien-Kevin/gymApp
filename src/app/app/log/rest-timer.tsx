"use client";
// Client Component: de rusttimer die opduikt als je een set afvinkt. Hij zweeft
// onderaan binnen duimbereik en schuift niets op, zodat je nooit naast een vinkje tikt.
// Er wordt niets opgeslagen in de database; enkel je rusttijd op dit toestel.
import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Ring } from "@/components/ui/ring";

/** 95 → "1:35" */
export const formatRest = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Zoveel ms blijft "Rust voorbij" nog staan. */
const HIDE_AFTER = 15_000;

export function RestTimer({
  startedAt,
  seconds,
  onAdjust,
  onClose,
}: {
  startedAt: number;
  seconds: number;
  onAdjust: (change: number) => void;
  onClose: () => void;
}) {
  // We tellen niet af met "min één per tik": een browser vertraagt timers als je scherm
  // uit gaat. We vergelijken met de klok, dus na het ontgrendelen klopt de tijd nog.
  const [now, setNow] = useState(startedAt);
  const endsAt = startedAt + seconds * 1000;
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const finished = left === 0;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!finished) return;
    navigator.vibrate?.([200, 100, 200]); // Bestaat niet op iPhone, vandaar "?."
    const timer = setTimeout(onClose, HIDE_AFTER);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose is elke render nieuw; enkel "finished" telt.
  }, [finished]);

  return (
    // data-rest-timer: globals.css schuift meldingen omhoog zolang dit element bestaat.
    <div data-rest-timer className="animate-rise fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm">
      <div className="flex items-center gap-1 rounded-2xl border bg-popover p-2 pl-3">
        <Ring value={finished ? 1 : left / seconds} className="size-10" />
        <p role="timer" className="ml-2 min-w-0 flex-1">
          <span className="block text-xs text-chalk/70">{finished ? "Rust voorbij" : "Rust"}</span>
          <span className="block text-xl leading-tight font-bold tabular-nums">{finished ? "Volgende set!" : formatRest(left)}</span>
        </p>
        {!finished && (
          <>
            <Button variant="ghost" size="sm" className="px-2 tabular-nums" aria-label="30 seconden minder rust" disabled={seconds <= 30} onClick={() => onAdjust(-30)}>
              −30
            </Button>
            <Button variant="ghost" size="sm" className="px-2 tabular-nums" aria-label="30 seconden meer rust" disabled={seconds >= 600} onClick={() => onAdjust(30)}>
              +30
            </Button>
          </>
        )}
        <Button variant="ghost" size="icon" aria-label="Rusttimer sluiten" onClick={onClose}>
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      {/* Een schermlezer hoort enkel begin en einde, niet elke seconde. */}
      <p role="status" className="sr-only">
        {finished ? "Rust voorbij, volgende set" : "Rusttimer gestart"}
      </p>
    </div>
  );
}
