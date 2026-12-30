// Server Component: rolcontrole op de server + de vaste structuur van het
// trainerdashboard (zijbalk op desktop; op gsm en tablet een kopbalk en een
// tabbalk onderaan).
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getUnreadNotificationCount } from "@/lib/data";
import { APP_NAME } from "@/lib/config";
import { TrainerNav } from "./trainer-nav";
import { signOut } from "@/app/(auth)/actions";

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
      <aside className="sticky top-0 z-30 border-b border-chalk/15 bg-ink lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-5 lg:block lg:h-auto lg:py-6">
          <p className="text-sm font-bold uppercase tracking-[0.3em]">
            <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-[3px] bg-primary align-middle" />
            {APP_NAME}
          </p>
          <p className="hidden text-sm text-chalk/60 lg:mt-1 lg:block">Trainer</p>
          {/* Op kleine schermen is de zijbalk-footer verborgen: uitloggen staat dan hier. */}
          <div className="flex items-center gap-1 lg:hidden">
            <NotificationBell userId={profile.id} initialCount={unread} href="/trainer/meldingen" />
            <ThemeToggle />
            <form action={signOut}>
              <button type="submit" className="min-h-10 px-2 text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
                Uitloggen
              </button>
            </form>
          </div>
        </div>
        <TrainerNav variant="side" />
        <div className="hidden border-t border-chalk/15 p-5 lg:mt-auto lg:block">
          <p className="truncate font-semibold">{profile.full_name}</p>
          <p className="mb-3 text-sm text-chalk/60">
            Code <span className="font-mono font-semibold text-primary">{profile.invite_code}</span>
          </p>
          <div className="flex items-center justify-between">
            <form action={signOut}>
              <button type="submit" className="text-sm text-chalk/70 underline underline-offset-4 hover:text-chalk">
                Uitloggen
              </button>
            </form>
            <div className="flex items-center">
              <NotificationBell userId={profile.id} initialCount={unread} href="/trainer/meldingen" />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </aside>
      <main id="main" className="w-full min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 lg:px-12 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <TrainerNav variant="bottom" />
    </div>
  );
}
