// Server Component: controleert de rol op de server vóór er iets gerenderd wordt.
// De map heet "app" omdat de URL /app is (src/app/ is de App Router-map zelf).
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getUnreadNotificationCount } from "@/lib/data";
import { Brand } from "@/components/nav/brand";
import { MobileHeader } from "@/components/nav/mobile-header";
import { SettingsLink } from "@/components/nav/settings-link";
import { MemberNav } from "./member-nav";

// Persoonlijke pagina's: zoekmachines mogen ze niet indexeren (ook al zouden ze
// zonder login enkel de loginpagina zien). robots.ts sluit ze ook uit.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MemberLayout({ children }: LayoutProps<"/app">) {
  // Tweede controle naast de proxy: is dit écht een member? Zo niet, dan
  // stuurt requireRole door en wordt geen enkele pagina hieronder gerenderd.
  const [profile, unread] = await Promise.all([requireRole("member"), getUnreadNotificationCount()]);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary">
        Naar inhoud
      </a>
      <header className="sticky top-0 z-30 border-b border-tint/15 bg-ink/85 backdrop-blur-lg">
        <div className="md:hidden">
          <MobileHeader area="member" userId={profile.id} unread={unread} />
        </div>
        <div className="mx-auto hidden h-14 max-w-3xl items-center justify-between px-4 md:flex">
          <Brand />
          <div className="flex items-center">
            <MemberNav />
            <NotificationBell userId={profile.id} initialCount={unread} href="/app/meldingen" />
            <SettingsLink href="/app/instellingen" />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-12">
        {children}
      </main>
    </div>
  );
}
