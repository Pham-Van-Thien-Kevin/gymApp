// Server Component: haalt de sets van één oefening op, rekent per dag de
// zwaarste set en het geschatte 1RM uit, en geeft enkel die punten door aan de
// grafiek (Client Component). Zo gaat er weinig data naar de browser.
//
// Met ?exercise=sbd tonen we squat, bench en deadlift samen. Heb je die
// gelogd, dan is dat ook wat je eerst ziet.
import { getBodyMetrics, getLoggedExercises, getSetLog, getSetLogs, getStrengthTests } from "@/lib/data";
import { cookies } from "next/headers";
import { GL_SEX_COOKIE } from "@/lib/gl";
import { GlPoints } from "./gl-points";
import { BIG_THREE, BIG_THREE_VIEW, bigThreeLift, type BigThreeLift } from "@/lib/exercises";
import { roundToIncrement } from "@/lib/rpe";
import { bestTestedMaxes, buildProgressSeries, combineByDate, formatKg, formatLoad, pickReferenceE1rm, weeklyTonnage, type ProgressPoint } from "@/lib/stats";
import { formatDate, startOfWeek, todayISO } from "@/lib/dates";
import { EmptyState, Stat } from "@/components/ui/layout";
import { TrendChart, type TrendSeries } from "@/components/charts/trend-chart";
import { ExercisePicker } from "./exercise-picker";

type Option = { id: string; name: string; count: number };

const LIFT_LABEL: Record<BigThreeLift, string> = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };

// Elke lift zijn eigen kleur (tokens in globals.css) én lijnpatroon, zodat je ze
// ook zonder kleur uit elkaar houdt. De kleur hoort bij de
// lift, niet bij de plaats in de lijst: zonder squat-data blijft bench blauw.
const LIFT_STYLE: Record<BigThreeLift, Pick<TrendSeries, "color" | "dash">> = {
  squat: { color: "var(--color-lift-squat)" },
  bench: { color: "var(--color-lift-bench)", dash: "7 5" },
  deadlift: { color: "var(--color-lift-deadlift)", dash: "1 5" },
};

export async function ProgressPanel({ memberId, exerciseId }: { memberId: string; exerciseId?: string }) {
  const options = await getLoggedExercises(memberId);
  if (options.length === 0) {
    return <EmptyState title="Nog geen data">Log een paar trainingen met gewicht en je ziet hier je progressie.</EmptyState>;
  }

  const hasBigThree = options.some((option) => bigThreeLift(option.name));
  const chosen = options.find((option) => option.id === exerciseId);
  const showBigThree = hasBigThree && (exerciseId === BIG_THREE_VIEW || (!chosen && !exerciseId));

  return (
    <div className="flex flex-col gap-5">
      <ExercisePicker options={options} selectedId={showBigThree ? BIG_THREE_VIEW : (chosen ?? options[0]).id} showBigThree={hasBigThree} />
      {showBigThree ? <BigThreeChart memberId={memberId} options={options} /> : <ExerciseChart memberId={memberId} exercise={chosen ?? options[0]} />}
    </div>
  );
}

/**
 * "Wat kan ik nu?" Hetzelfde geschatte 1RM als de voorstellen in de logger
 * (pickReferenceE1rm). Is je laatste training te lang geleden, dan het meest
 * recente punt, met de datum erbij zodat je ziet hoe oud de schatting is.
 */
function currentEstimate(series: ProgressPoint[], today: string) {
  const reference = pickReferenceE1rm(series, today);
  if (reference) return { e1rm: reference.e1rm, hint: `Gemiddelde van je laatste trainingen (tot ${formatDate(reference.date)})` };
  const last = series.at(-1);
  return last ? { e1rm: last.e1rm, hint: `Uit ${last.bestSet} (${formatDate(last.date)})` } : null;
}

async function BigThreeChart({ memberId, options }: { memberId: string; options: Option[] }) {
  // Een sporter kan twee oefeningen "Squat" hebben (standaardbibliotheek én
  // import): alle ids per lift samen, zodat de geschiedenis niet in twee valt.
  const idsByLift = Object.fromEntries(BIG_THREE.map((lift) => [lift, options.filter((o) => bigThreeLift(o.name) === lift).map((o) => o.id)])) as Record<BigThreeLift, string[]>;
  const [rows, bodyMetrics, tests, cookieStore] = await Promise.all([
    getSetLogs(memberId, Object.values(idsByLift).flat()),
    getBodyMetrics(memberId),
    getStrengthTests(memberId),
    cookies(),
  ]);
  const prs = bestTestedMaxes(tests);
  const glSex = cookieStore.get(GL_SEX_COOKIE)?.value === "V" ? "V" : "M";
  // Laatste meting (de lijst is oud → nieuw), voor de GL-punten.
  const bodyweight = bodyMetrics.at(-1)?.weight ?? null;
  const today = todayISO();

  const perLift = Object.fromEntries(
    BIG_THREE.map((lift) => [lift, buildProgressSeries(rows.filter((row) => idsByLift[lift].includes(row.exercise_id)))]),
  ) as Record<BigThreeLift, ProgressPoint[]>;
  const lifts = BIG_THREE.filter((lift) => perLift[lift].length > 0);

  if (lifts.length === 0) {
    return <EmptyState title="Geen sets met gewicht">Voor squat, bench en deadlift zijn nog geen sets met een gewicht gelogd.</EmptyState>;
  }

  const estimates = Object.fromEntries(BIG_THREE.map((lift) => [lift, perLift[lift].length ? currentEstimate(perLift[lift], today) : null]));
  // Per lift: je geteste PR (Maxima per blok) als je die hebt, anders de schatting (afgerond).
  const maxFor = (lift: BigThreeLift) => prs[lift]?.kg ?? (estimates[lift] ? roundToIncrement(estimates[lift]!.e1rm) : null);
  const complete = BIG_THREE.every((lift) => maxFor(lift) !== null);
  const total = BIG_THREE.reduce((sum, lift) => sum + (maxFor(lift) ?? 0), 0);
  const tonnage = combineByDate(
    Object.fromEntries(lifts.map((lift) => [lift, weeklyTonnage(rows.filter((row) => idsByLift[lift].includes(row.exercise_id)))])),
  );
  // weeklyTonnage gebruikt de maandag als datum, dus zo herkennen we de lopende week.
  const thisWeek = startOfWeek(today);
  const allTested = BIG_THREE.every((lift) => prs[lift]);

  return (
    <>
      <p className="-mb-2 text-sm text-chalk/60">Je 1RM: je geteste PR uit Maxima per blok, met eronder wat je sets nu schatten.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {BIG_THREE.map((lift) => {
          const pr = prs[lift];
          const estimate = estimates[lift];
          return pr ? (
            <Stat
              key={lift}
              label={`${LIFT_LABEL[lift]} · PR`}
              value={formatKg(pr.kg)}
              hint={`Getest (${pr.label})${estimate ? ` · nu geschat ${formatLoad(estimate.e1rm)}` : ""}`}
            />
          ) : (
            <Stat
              key={lift}
              label={`${LIFT_LABEL[lift]} · geschat`}
              value={formatLoad(estimate?.e1rm)}
              hint={estimate ? `${estimate.hint} · nog geen geteste max` : "Nog niet gelogd"}
            />
          );
        })}
        <Stat label="Total" value={complete ? formatKg(total) : "–"} hint={!complete ? "Niet alle drie bekend" : allTested ? "Som van je PR's" : "Deels geschat"} />
        {/* GL enkel met een volledige total: anders vergelijk je appels met peren. */}
        {complete && <GlPoints total={total} bodyweight={bodyweight} initialSex={glSex} />}
      </div>
      <TrendChart
        title="Zwaarste set per training: squat, bench en deadlift"
        // Per lift de zwaarste set die dag: wat je echt deed, geen schatting.
        data={combineByDate(
          Object.fromEntries(lifts.map((lift) => [lift, perLift[lift].map((p) => ({ date: p.date, value: p.heaviest, detail: p.heaviestSet }))])),
        )}
        series={lifts.map((lift) => ({ key: lift, label: LIFT_LABEL[lift], detailKey: `${lift}Detail`, ...LIFT_STYLE[lift] }))}
      />
      <p className="text-sm text-chalk/60">De grafiek toont je zwaarste set per training. Tik op een punt voor reps en RPE.</p>

      <h3 className="mt-4 font-semibold">Volume per week</h3>
      <p className="-mt-3 text-sm text-chalk/60">
        Tonnage: gewicht × reps van al je sets, per week opgeteld.
        {tonnage.some((week) => week.date === thisWeek) && " Deze week is nog bezig, dus dat punt kan nog stijgen."}
      </p>
      <TrendChart
        title="Tonnage per week: squat, bench en deadlift"
        height={200}
        data={tonnage}
        ongoingDate={thisWeek}
        series={lifts.map((lift) => ({ key: lift, label: LIFT_LABEL[lift], ...LIFT_STYLE[lift] }))}
      />
    </>
  );
}

async function ExerciseChart({ memberId, exercise }: { memberId: string; exercise: Option }) {
  const series = buildProgressSeries(await getSetLog(memberId, exercise.id));
  if (series.length === 0) {
    return <EmptyState title="Geen sets met gewicht">Voor {exercise.name} zijn nog geen sets met een gewicht gelogd.</EmptyState>;
  }
  const heaviest = series.reduce((best, point) => (point.heaviest > best.heaviest ? point : best));
  const estimate = currentEstimate(series, todayISO());

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Geschat 1RM" value={formatLoad(estimate?.e1rm)} hint={estimate?.hint} />
        <Stat label="Zwaarste set ooit" value={formatKg(heaviest.heaviest)} hint={`${heaviest.heaviestSet} (${formatDate(heaviest.date)})`} />
      </div>
      <TrendChart
        title={`Zwaarste set per training: ${exercise.name}`}
        data={series.map((point) => ({ date: point.date, heaviest: point.heaviest, detail: point.heaviestSet }))}
        series={[{ key: "heaviest", label: "Zwaarste set", detailKey: "detail" }]}
      />
    </>
  );
}
