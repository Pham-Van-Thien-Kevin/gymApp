// Route Handler: GET /widget-data geeft de cijfers voor de iPhone-widget als JSON.
// Alleen lezen. De rolcontrole en RLS gelden net zoals bij een pagina: je krijgt
// enkel je eigen gegevens (of die van je cliënten).
import { getCurrentProfile } from "@/lib/auth";
import { getPhoneWidget } from "@/lib/widget-data";

// Persoonlijke gegevens: geen enkele cache onderweg mag dit antwoord bewaren.
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const profile = await getCurrentProfile();
  // Een 401 en geen redirect naar /login: een script kan niets met een HTML-pagina.
  if (!profile) return Response.json({ error: "Niet ingelogd" }, { status: 401, headers });
  return Response.json(await getPhoneWidget(profile), { headers });
}
