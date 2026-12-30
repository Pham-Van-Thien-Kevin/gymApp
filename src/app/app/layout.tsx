// Server Component: controleert de rol op de server vóór er iets gerenderd wordt.
// De map heet "app" omdat de URL /app is (src/app/ is de App Router-map zelf).
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getUnreadNotificationCount } from "@/lib/data";
import { APP_NAME } from "@/lib/config";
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
      <header className="sticky top-0 z-30 border-b border-chalk/15 bg-ink">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <p className="text-sm font-bold uppercase tracking-[0.3em]">
            <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-[3px] bg-primary align-middle" />
            {APP_NAME}
          </p>
          <div className="flex items-center gap-1">
            <MemberNav variant="top" />
            <NotificationBell userId={profile.id} initialCount={unread} href="/app/meldingen" />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-28 md:pb-12">
        {children}
      </main>
      <MemberNav variant="bottom" />
    </div>
  );
}
