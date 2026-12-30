import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { PhoneWidgetPage } from "@/components/widgets/phone-widget-page";

export const metadata: Metadata = { title: "iPhone-widget" };

export default async function WidgetPage() {
  return <PhoneWidgetPage profile={await requireRole("trainer")} />;
}
