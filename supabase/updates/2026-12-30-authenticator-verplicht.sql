-- =============================================================================
-- Liftlog update 2026-12-30: de code van je authenticator verplicht in de database
--
-- Voor een database die al draait (online). Dit script WIST NIETS en wijzigt geen
-- enkele rij: het voegt de functie second_factor_ok toe, zet één extra policy op elke
-- tabel en vervangt current_app_role, is_trainer_of en leave_trainer. Veilig om opnieuw
-- uit te voeren. Een nieuwe installatie heeft dit niet nodig: schema.sql bevat het al.
--
-- Uitvoeren: Supabase → SQL Editor → New query → plakken → Run.
-- Alles staat in één transactie: gaat er iets mis, dan verandert er niets.
-- =============================================================================

begin;

-- >>> AUTHENTICATOR (dit blok staat letterlijk ook in supabase/updates/2026-12-30-authenticator-verplicht.sql)
-- Stelde je een authenticator in, dan geeft de database je gegevens pas vrij na de
-- code. De app vraagt die code al; dit houdt ook iemand tegen die met je wachtwoord
-- rechtstreeks met Supabase praat, buiten de app om.

-- Mag deze sessie aan gegevens? Ja als de code is ingevuld ("aal2" in het token), of
-- als dit account geen bevestigde authenticator heeft. Zonder authenticator verandert er dus niets.
-- security definer: gewone gebruikers mogen auth.mfa_factors niet zelf lezen.
create or replace function public.second_factor_ok()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors
      where user_id = (select auth.uid()) and status = 'verified'
    )
$$;
revoke execute on function public.second_factor_ok() from public, anon;
grant execute on function public.second_factor_ok() to authenticated;

-- Eén extra regel per tabel. "restrictive" = komt BOVENOP de bestaande policies (en),
-- terwijl gewone policies elkaar aanvullen (of). De bestaande policies blijven zoals ze zijn.
do $$
declare
  t text;
begin
  foreach t in array array[
    'body_metrics', 'cardio_entries', 'exercises', 'import_batches', 'notifications', 'profiles',
    'program_assignments', 'program_days', 'program_exercises', 'programs', 'strength_tests',
    'training_blocks', 'weekly_checkins', 'workout_drafts', 'workout_exercises', 'workout_feedback',
    'workout_sets', 'workouts'
  ] loop
    execute format('drop policy if exists "authenticator verplicht" on public.%I', t);
    -- (select …) = Postgres berekent het één keer per query en niet voor elke rij.
    execute format(
      'create policy "authenticator verplicht" on public.%I as restrictive for all to authenticated
         using ((select public.second_factor_ok())) with check ((select public.second_factor_ok()))', t);
  end loop;
end;
$$;

-- "security definer"-functies slaan policies over, dus die controleren het zelf.
-- current_app_role() beschermt join_trainer en regenerate_invite_code;
-- is_trainer_of() beschermt move_workout en set_coach_weights.
create or replace function public.current_app_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) and (select public.second_factor_ok()) $$;

create or replace function public.is_trainer_of(member uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = member and trainer_id = (select auth.uid())
  ) and (select public.second_factor_ok())
$$;

create or replace function public.leave_trainer()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.second_factor_ok() then
    raise exception 'Vul eerst de code van je authenticator in.';
  end if;
  update public.profiles set trainer_id = null where id = (select auth.uid());
  -- Het schema van de oude trainer is niet langer actief.
  update public.program_assignments set active = false
  where member_id = (select auth.uid()) and active;
end;
$$;
-- <<< AUTHENTICATOR

commit;

-- CONTROLE: geeft 0 rijen. Elke tabel die hier wél staat, mist de extra regel.
select tablename as tabel_zonder_regel
from pg_tables t
where schemaname = 'public' and not exists (
  select 1 from pg_policies p
  where p.schemaname = 'public' and p.tablename = t.tablename and p.policyname = 'authenticator verplicht'
);

-- NOODGEVAL. Gsm én sleutel kwijt? Verwijder dan je authenticator (vul je e-mailadres in);
-- daarna log je weer in met enkel je wachtwoord:
--   delete from auth.mfa_factors
--   where user_id = (select id from auth.users where email = 'jouw@emailadres');
--
-- Alles uitzetten? Dan laat deze functie weer iedereen door zoals vroeger:
--   create or replace function public.second_factor_ok() returns boolean
--   language sql stable security definer set search_path = '' as $$ select true $$;
