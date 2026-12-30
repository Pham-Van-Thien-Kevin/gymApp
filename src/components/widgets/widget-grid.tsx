// Server Components: het raster met widgets op Home (sporter) en Cliënten (trainer).
import type { ReactNode } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { SmartphoneIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/roles";
import { hiddenWidgets, widgetCookie, WIDGETS } from "@/lib/widgets";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/layout";
import { WidgetPicker } from "./widget-picker";

type WidgetId<R extends Role> = (typeof WIDGETS)[R][number]["id"];

/**
 * render: per widget een functie. Een verborgen widget wordt niet aangeroepen, en
 * haalt dus ook geen data op.
 */
export async function WidgetGrid<R extends Role>({ role, render }: { role: R; render: Record<WidgetId<R>, () => ReactNode> }) {
  const hidden = hiddenWidgets((await cookies()).get(widgetCookie(role))?.value);
  const visible = WIDGETS[role].filter(({ id }) => !hidden.includes(id));
  return (
    <Section
      title="Widgets"
      action={
        <span className="flex gap-1">
          <Link href={role === "trainer" ? "/trainer/widget" : "/app/widget"} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <SmartphoneIcon aria-hidden="true" />
            iPhone
          </Link>
          <WidgetPicker role={role} hidden={hidden} />
        </span>
      }
    >
      {visible.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {visible.map(({ id }) => (
            // De ringen zijn twee vakken breed.
            <li key={id} className={cn("min-w-0", id === "ringen" && "col-span-2")}>
              {render[id as WidgetId<R>]()}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-chalk/70">Alle widgets staan uit. Zet ze aan met Aanpassen.</p>
      )}
    </Section>
  );
}

/** Eén widget: de hele tegel is een link. */
export function Widget({ label, href, value, children }: { label: string; href: string; value?: ReactNode; children?: ReactNode }) {
  return (
    <Link href={href} className="flex h-full min-h-32 flex-col rounded-2xl bg-card p-4 transition hover:bg-card-hover active:scale-[0.98]">
      <span className="text-sm text-chalk/60">{label}</span>
      {value !== undefined && <span className="mt-1 text-2xl leading-tight font-bold tracking-tight tabular-nums">{value}</span>}
      {children && <span className="mt-auto block pt-2 text-sm text-chalk/70">{children}</span>}
    </Link>
  );
}

/** Voortgangsbalk; versiering, dus zet het cijfer er altijd als tekst bij. */
export function Bar({ value, total }: { value: number; total: number }) {
  return (
    <span aria-hidden="true" className="mb-2 block h-1.5 overflow-hidden rounded-full bg-tint/15">
      <span className="block h-full rounded-full bg-primary" style={{ width: `${total > 0 ? Math.min(100, (value / total) * 100) : 0}%` }} />
    </span>
  );
}
