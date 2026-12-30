// Server Component: rolcontrole op de server + de vaste structuur van het
// trainerdashboard (zijbalk op desktop; op gsm en tablet een kopbalk met een
// zijmenu).
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getUnreadNotificationCount } from "@/lib/data";
import { Brand } from "@/components/nav/brand";
import { MobileHeader } from "@/components/nav/mobile-header";
import { SettingsLink } from "@/components/nav/settings-link";
import { TrainerNav } from "./trainer-nav";

// Persoonlijke pagina's: zoekmachines mogen ze niet indexeren (ook al zouden ze
// zonder login enkel de loginpagina zien). robots.ts sluit ze ook uit.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function TrainerLayout({ children }: LayoutProps<"/trainer">) {
  const [profile, unread] = await Promise.all([requireRole("trainer"), getUnreadNotificationCount()]);

  return (
    <div className="flex min-h-full flex-1 flex-col lg:flex-row">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary">
        Naar inhoud
      </a>
      <header className="sticky top-0 z-30 border-b border-tint/15 bg-ink/85 backdrop-blur-lg lg:hidden">
        <MobileHeader area="trainer" userId={profile.id} unread={unread} />
      </header>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-tint/15 lg:flex">
        <div className="px-5 py-6">
          <Brand />
          <p className="mt-1 text-sm text-chalk/60">Trainer</p>
        </div>
        <TrainerNav />
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-tint/15 py-3 pr-3 pl-5">
          <p className="min-w-0 truncate font-semibold">{profile.full_name}</p>
          <div className="flex">
            <NotificationBell userId={profile.id} initialCount={unread} href="/trainer/meldingen" />
            <SettingsLink href="/trainer/instellingen" />
          </div>
        </div>
      </aside>
      <main id="main" className="w-full min-w-0 flex-1 px-4 pt-6 pb-12 sm:px-8 lg:px-12 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
