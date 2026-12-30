// Server Component: de kopbalk op gsm, voor sporter én trainer. Links de
// menuknop, in het midden de appnaam, rechts de meldingen en het tandwiel.
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Brand } from "./brand";
import type { NavArea } from "./items";
import { MobileMenu } from "./mobile-menu";
import { SettingsLink } from "./settings-link";

const BASE: Record<NavArea, string> = { member: "/app", trainer: "/trainer" };

export function MobileHeader({ area, userId, unread }: { area: NavArea; userId: string; unread: number }) {
  return (
    // 1fr auto 1fr: de zijkanten zijn even breed, dus de naam staat echt in het midden.
    <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center px-2">
      <div className="justify-self-start">
        <MobileMenu area={area} />
      </div>
      <Brand />
      <div className="flex justify-self-end">
        <NotificationBell userId={userId} initialCount={unread} href={`${BASE[area]}/meldingen`} />
        <SettingsLink href={`${BASE[area]}/instellingen`} />
      </div>
    </div>
  );
}
