"use client";
// Client Component: de tabbladen van een cliënt (Tabs van shadcn/ui). Elk tabblad
// is een link met ?tab=… in de URL: de server haalt dan enkel de data van dat
// tabblad op. Daarom staat er ook maar één TabsContent: die van het open tabblad.
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function ClientTabs({ tabs, current, children }: { tabs: { value: string; label: string; href: string }[]; current: string; children: ReactNode }) {
  // Op gsm passen niet alle tabbladen naast elkaar: schuif het open tabblad in beeld.
  // Enkel de rij zelf scrolt (scrollTo), niet de pagina.
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    const active = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row && active) row.scrollTo({ left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2 });
  }, [current]);

  return (
    <Tabs value={current} className="gap-0">
      {/* Onder de kopbalk blijven plakken (die is 3.5rem hoog op gsm en tablet, op desktop is er geen). */}
      <div ref={rowRef} className="sticky top-14 z-20 -mx-4 mb-8 overflow-x-auto border-b bg-ink px-4 sm:-mx-8 sm:px-8 lg:top-0 lg:mx-0 lg:px-0">
        <TabsList variant="line" aria-label="Tabbladen" className="h-12 p-0 group-data-horizontal/tabs:h-12">
          {tabs.map((tab) => (
            // nativeButton={false}: het tabblad is een <a> en geen <button>.
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              nativeButton={false}
              render={<Link href={tab.href} scroll={false} />}
              className="h-12 px-3 font-semibold after:bg-primary group-data-horizontal/tabs:after:bottom-0"
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={current} className="text-base">
        {children}
      </TabsContent>
    </Tabs>
  );
}
