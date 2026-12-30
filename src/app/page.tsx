// Server Component zonder data: de publieke startpagina. Ze heeft geen login
// nodig, dus Next.js rendert ze één keer tijdens de build (statisch) en het CDN
// serveert ze meteen. Ben je ingelogd, dan stuurt de proxy je al door naar je
// eigen startpagina (zie src/lib/supabase/proxy.ts).
//
// Dit is ook de pagina die Google indexeert: echte tekst, één <h1>, koppen in
// volgorde en beschrijvende links.
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Brand } from "@/components/nav/brand";
import { APP_DESCRIPTION, APP_NAME, SITE_URL } from "@/lib/config";

// Canonical enkel hier: in de root layout zou elke pagina zeggen "ik ben de homepage".
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Structured data (schema.org): vertelt zoekmachines in vaste velden wat dit is,
// namelijk een gratis webapp. Bezoekers zien dit niet.
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: APP_NAME,
  description: APP_DESCRIPTION,
  url: SITE_URL,
  inLanguage: "nl",
  applicationCategory: "HealthApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
};

const FEATURES = [
  {
    title: "Zie wat je vorige keer deed",
    text: "Klopte je RPE, dan neem je hetzelfde gewicht. Was het te zwaar of te licht, dan zie je meteen met hoeveel kilo je verdergaat.",
  },
  {
    title: "Schijvencalculator",
    text: "Per set zie je welke schijven je per kant op de stang legt. Geen hoofdrekenen tussen je sets.",
  },
  {
    title: "Squat, bench en deadlift in één oogopslag",
    text: "Je zwaarste set per training in één grafiek, met bovenaan je geschat 1RM en je total.",
  },
  {
    title: "Het schema van je coach",
    text: "Je trainer zet je schema online. Loggen opent meteen de sessie van vandaag.",
  },
  {
    title: "Google Sheets in en uit",
    text: "Importeer je coachingsheet met één link en exporteer alles terug naar hetzelfde template.",
  },
  {
    title: "Dashboard voor coaches",
    text: "Wie traint, wie niet, wie pijn meldt: je ziet meteen wie aandacht nodig heeft en geeft feedback per training.",
  },
];

export default function LandingPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
      <header className="flex h-16 items-center justify-between">
        <Brand />
        <Link href="/login" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
          Inloggen
        </Link>
      </header>

      <main id="main" className="flex-1">
        <section className="py-16 sm:py-24">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-primary">Powerlift tracker</p>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">Train volgens schema. Zie wat je echt kan.</h1>
          <p className="mt-6 max-w-2xl text-lg text-chalk/75">
            {APP_NAME} is het trainingslogboek voor powerlifters en hun coach: sets loggen met RPE, je gewichten van vorige keer,
            progressie op squat, bench en deadlift, en het schema van je trainer altijd bij de hand.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/register" className={buttonVariants({ size: "lg" })}>
              Gratis account maken
            </Link>
            <Link href="/login" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              Ik heb al een account
            </Link>
          </div>
        </section>

        <section aria-labelledby="features-title" className="border-t border-tint/15 py-16">
          <h2 id="features-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Gemaakt voor de grote drie
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="rounded-xl bg-card p-5">
                <h3 className="font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-chalk/70">{feature.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="coach-title" className="mb-16 rounded-xl bg-card p-8 sm:p-12">
          <h2 id="coach-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Coach je sporters?
          </h2>
          <p className="mt-3 max-w-2xl">
            Maak een trainersaccount, deel je uitnodigingscode en je sporters verschijnen in je dashboard, met hun trainingen,
            check-ins en progressie.
          </p>
          <Link href="/register" className={buttonVariants({ variant: "secondary", className: "mt-6" })}>
            Start als trainer
          </Link>
        </section>
      </main>

      <footer className="border-t border-tint/15 py-6 text-sm text-chalk/60">
        © {APP_NAME} · Gemaakt voor powerlifters en hun coaches
      </footer>
    </div>
  );
}
