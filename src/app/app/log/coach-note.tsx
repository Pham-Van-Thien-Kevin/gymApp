// Tekst van je coach in de logger: bij één oefening, of de feedback op je vorige
// training. Een lijn links en het woord "Coach" tonen dat dit niet van jou komt.
import type { ReactNode } from "react";
import { MessageSquareTextIcon } from "lucide-react";

export function CoachNote({ title = "Coach", children }: { title?: string; children: ReactNode }) {
  return (
    <div className="my-1 rounded-r-lg border-l-3 border-primary bg-primary/10 px-3 py-2 text-sm">
      <p className="flex items-center gap-1.5 font-semibold text-primary">
        <MessageSquareTextIcon aria-hidden="true" className="size-4 shrink-0" />
        {title}
      </p>
      <div className="mt-0.5 break-words whitespace-pre-wrap">{children}</div>
    </div>
  );
}
