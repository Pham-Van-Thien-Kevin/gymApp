# Liftlog: regels voor elke update

@AGENTS.md

Powerlift tracker (Next.js App Router, React, Tailwind v4, Supabase, Vercel). De app is in het **Nederlands** en heeft **echte gebruikers**. Uitleg over de opbouw staat in `README.md`.

## 1. De database: nooit iets kapotmaken

- De online database bevat echte trainingen. Voer online **nooit** `supabase/schema.sql` (wist alles) of `supabase/seed.sql` (demo-accounts met een publiek wachtwoord) uit.
- Een databasewijziging kan enkel met een nieuw script in `supabase/updates/` dat alleen iets **toevoegt**. Vraag eerst toestemming; de eigenaar voert het zelf uit, vóór de code online gaat.
- Verander nooit opgeslagen waarden (bv. `AMAZING`, `NEUTRAAL`, `BAD`), enkel de tekst op het scherm.
- Test nooit met echte accounts of tegen de online database. Gebruik een lokale Supabase of nepgegevens. Let op: de logger bewaart al bij één tik.
- Een nieuwe tabel krijgt RLS én de policy `authenticator verplicht`. Een nieuwe `security definer`-functie controleert zelf `second_factor_ok()` (zie `supabase/updates/2026-12-30-authenticator-verplicht.sql`).
- Elke tabel is beveiligd met RLS. Elke pagina en Server Action begint met `requireRole()` of `getCurrentProfile()`.

## 2. Geheimen: de repo is publiek

- Zet nooit wachtwoorden, sleutels, tokens, e-mailadressen of persoonlijke gegevens in code, README, tests of commits. Echte waarden staan enkel in `.env.local` en in Vercel.
- Gebruik enkel de *publishable* key van Supabase, nooit de *secret* of *service_role* key.
- Controleer dit vóór elke push (geen resultaat = goed):

  ```bash
  git diff origin/main -- . ':!package-lock.json' ':!CLAUDE.md' | grep '^+' | grep -E 'eyJ[A-Za-z0-9_-]{9}|sb_secret_[A-Za-z0-9]|PRIVATE KEY|postgres.*:.*@'
  ```

## 3. Afspraken over de app

- **Gewicht in de logger**: hetzelfde als vorige keer als de RPE klopte, anders omgerekend (`src/lib/next-weight.ts`). Het gewicht van de coach gaat altijd voor. Geen knop die alles invult; de velden tonen het gewicht in het grijs.
- **Tekst van de coach** (notities bij een oefening, feedback) blijft altijd zichtbaar en wordt nooit overschreven door een notitie van de sporter.
- De RPE-opbouw per blok geldt enkel voor squat, bench en deadlift, niet voor varianten zoals paused.
- Eigen ontwerp: laat je inspireren, maar neem geen design van Apple of anderen over. Geen vaste navigatiebalk onderaan.
- Werkt op 390 px en 1440 px, in licht en donker. Knoppen zijn minstens 44 px hoog. Kleur is nooit de enige drager van betekenis.
- Gebruik de kleuren uit `src/app/globals.css` en de componenten in `src/components/ui`. Geen nieuwe dependencies zonder te vragen.

## 4. Code

- Rekenwerk staat in pure functies in `src/lib`, met een test in `tests/`. Databasequeries staan in `src/lib/data.ts`.
- Commentaar en commits in het Nederlands: leg uit **waarom**, niet wat. De eigenaar is student en wil elke regel kunnen uitleggen.
- Leg na elke wijziging kort uit welke bestanden je aanpaste, welke keuzes je maakte en welke concepten erachter zitten.

## 5. Checklist vóór je pusht

Alles moet slagen. Faalt er iets, dan gaat er niets online.

1. `npx next typegen && npx tsc --noEmit`
2. `npm run lint` (ook geen waarschuwingen)
3. `npm test`
4. `npm run build`
5. `npm audit`: geen nieuwe lekken in wat online draait (`--omit=dev`). Voeg `--omit=dev` niet toe aan `npm audit fix`: dat verwijdert de ontwikkelpakketten.
6. `git diff --stat origin/main -- supabase`: leeg, tenzij de eigenaar de wijziging goedkeurde.
7. De controle op geheimen uit deel 2.
8. De gewijzigde schermen bekeken op gsm en desktop, licht en donker.

## 6. Online zetten

- Push of merge naar `main` **enkel als de eigenaar het vraagt**: `main` staat na enkele minuten live voor alle gebruikers.
- Eén commit per onderdeel. Nooit `--force` op `main`.
- Wacht tot de productie-deployment in Vercel op **Ready** staat, en controleer pas dan de live site: `/`, `/login` en `/register` geven 200, `/app` en `/trainer` sturen zonder login naar `/login`, `/widget-data` geeft 401.
- Gaat er iets mis? Zet in Vercel de vorige deployment terug (**Instant Rollback**) en zoek daarna de fout.
