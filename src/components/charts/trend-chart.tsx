"use client";
// Client Component: Recharts tekent SVG met JavaScript in de browser (meten van
// de breedte, hover-tooltip), dus deze grafiek moet een Client Component zijn.
// De data komt kant-en-klaar van een Server Component.
import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, LabelList, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, parseISODate, toISODate } from "@/lib/dates";
import { formatNumber } from "@/lib/stats";

export type TrendSeries = {
  key: string;
  label: string;
  /**
   * Reeksen verschillen niet enkel in kleur maar ook in
   * lijnpatroon: een SVG stroke-dasharray, bv. "6 4" (streepjes) of "1 5" (stippen).
   */
  dash?: string;
  opacity?: number;
  /** CSS-kleur van de lijn, standaard de hoofdkleur. Bv. "var(--color-lift-squat)". */
  color?: string;
  /** Sleutel met een tekst per punt (bv. "140 kg × 3 @ RPE 9") die de tooltip toont in plaats van enkel het getal. */
  detailKey?: string;
};

type Point = { date: string } & Record<string, number | string | null | undefined>;

// Assen, raster en labels zijn chalk (currentColor); de datalijnen hebben de hoofdkleur (primary), tenzij een reeks een eigen kleur meekrijgt.
// Een CSS-variabele werkt ook als SVG-attribuut, zo blijft de kleur in globals.css staan.
const PRIMARY = "var(--color-primary)";

export function TrendChart({
  data,
  series,
  unit = "kg",
  height = 260,
  title,
  ongoingDate,
}: {
  data: Point[];
  series: TrendSeries[];
  unit?: string;
  height?: number;
  title: string;
  /** Datum van een periode die nog loopt (bv. deze week): die krijgt het woord "bezig". */
  ongoingDate?: string;
}) {
  // Unieke id per grafiek: een SVG-verloop wordt via zijn id opgezocht, op de hele pagina.
  const fillId = useId();
  // Een tijd-as (getallen) i.p.v. tekstlabels: zo staan trainingen die 3 weken
  // uit elkaar liggen ook echt verder uit elkaar dan twee op opeenvolgende dagen.
  const rows = data.map((point) => ({ ...point, t: parseISODate(point.date).getTime() }));
  const ongoing = rows.find((row) => row.date === ongoingDate);
  const ongoingText = (date: string) => (date === ongoing?.date ? " (bezig)" : "");
  // Per reeks het laatste punt mét waarde: in een gecombineerde grafiek eindigt
  // niet elke lift op dezelfde dag. Een lopende periode slaan we over: het getal bij
  // de lijn is dan dat van de laatste volledige week.
  const lastIndex = Object.fromEntries(series.map((s) => [s.key, data.findLastIndex((point) => typeof point[s.key] === "number" && point.date !== ongoing?.date)]));

  return (
    <figure className="text-chalk">
      {series.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-chalk/80" aria-label="Legende">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <svg width="24" height="8" aria-hidden="true">
                <line
                  x1="0"
                  y1="4"
                  x2="24"
                  y2="4"
                  stroke={s.color ?? PRIMARY}
                  strokeWidth="2"
                  strokeOpacity={s.opacity ?? 1}
                  strokeDasharray={s.dash}
                  strokeLinecap="round"
                />
              </svg>
              {s.label}
            </li>
          ))}
        </ul>
      )}

      {/* role="img" + label: schermlezers krijgen een samenvatting; de details staan in de tabel eronder. */}
      <div role="img" aria-label={`${title}: ${rows.length} metingen`} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 20, right: 48, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="currentColor" strokeOpacity={0.1} vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t: number) => formatDate(toISODate(new Date(t)))}
              stroke="currentColor"
              strokeOpacity={0.3}
              tick={{ fill: "currentColor", fillOpacity: 0.7, fontSize: 12 }}
              tickLine={false}
              minTickGap={24}
            />
            <YAxis
              width={44}
              domain={["auto", "auto"]}
              // Labels tonen we zonder decimalen, dus enkel hele ticks: anders staat er "64, 64, 63".
              allowDecimals={false}
              stroke="currentColor"
              strokeOpacity={0.3}
              tick={{ fill: "currentColor", fillOpacity: 0.7, fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => formatNumber(value, 0)}
            />
            <Tooltip
              cursor={{ stroke: "currentColor", strokeOpacity: 0.3 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as Point;
                return (
                  <div className="rounded-lg border bg-card px-3 py-2 text-sm text-chalk">
                    <p className="font-semibold">{formatDate(point.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}{ongoingText(point.date)}</p>
                    {series.map((s) => {
                      const detail = s.detailKey ? point[s.detailKey] : undefined;
                      return (
                        <p key={s.key} className="tabular-nums text-chalk/80">
                          {s.label}:{" "}
                          <span className="font-semibold text-chalk">{typeof detail === "string" ? detail : formatValue(point[s.key], unit)}</span>
                        </p>
                      );
                    })}
                    {typeof point.detail === "string" && point.detail && <p className="mt-1 text-chalk/60">{point.detail}</p>}
                  </div>
                );
              }}
            />
            {ongoing && (
              <ReferenceLine
                x={ongoing.t}
                stroke="currentColor"
                strokeOpacity={0.4}
                strokeDasharray="3 4"
                label={{ value: "bezig", position: "top", fill: "currentColor", fontSize: 12, fontWeight: 600 }}
              />
            )}
            {/* Eén lijn krijgt een verloop eronder. Bij meer lijnen zouden de vlakken over elkaar liggen. */}
            {series.length === 1 && (
              <>
                <defs>
                  <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={series[0].color ?? PRIMARY} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={series[0].color ?? PRIMARY} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey={series[0].key}
                  stroke="none"
                  fill={`url(#${fillId})`}
                  connectNulls
                  isAnimationActive={false}
                  activeDot={false}
                />
              </>
            )}
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color ?? PRIMARY}
                strokeWidth={2}
                strokeOpacity={s.opacity ?? 1}
                strokeDasharray={s.dash}
                strokeLinecap="round"
                // strokeDasharray "0": enkel de lijn is gestreept, niet het bolletje.
                dot={{ r: 4, strokeDasharray: "0", fill: "var(--color-ink)", stroke: s.color ?? PRIMARY, strokeWidth: 2, strokeOpacity: s.opacity ?? 1 }}
                activeDot={{ r: 6, fill: s.color ?? PRIMARY, stroke: "var(--color-ink)", strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              >
                {/* Enkel het laatste punt krijgt een label: geen getal bij elk punt. */}
                <LabelList
                  dataKey={s.key}
                  content={({ x, y, value, index }) =>
                    index === lastIndex[s.key] && value != null ? (
                      <text x={Number(x) + (ongoing ? 0 : 8)} y={Number(y) + (ongoing ? -10 : 4)} textAnchor={ongoing ? "middle" : "start"} fill="currentColor" fontSize={12} fontWeight={600}>
                        {formatNumber(Number(value), 1)}
                      </text>
                    ) : null
                  }
                />
              </Line>
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-3 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center text-chalk/70 hover:text-chalk">Toon als tabel</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">{title}</caption>
          <thead className="text-chalk/60">
            <tr>
              <th scope="col" className="py-1 font-medium">Datum</th>
              {series.map((s) => (
                <th key={s.key} scope="col" className="font-medium">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((point) => (
              <tr key={point.date} className="border-t border-tint/10">
                <th scope="row" className="py-1 font-normal">{formatDate(point.date, { day: "numeric", month: "short", year: "numeric" })}{ongoingText(point.date)}</th>
                {series.map((s) => (
                  <td key={s.key}>{formatValue(point[s.key], unit)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function formatValue(value: number | string | null | undefined, unit: string) {
  return typeof value === "number" ? `${formatNumber(value, 1)} ${unit}` : "–";
}
