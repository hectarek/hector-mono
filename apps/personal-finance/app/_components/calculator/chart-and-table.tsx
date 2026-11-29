"use client";

import type { ChartConfig } from "@repo/ui/components/chart";
import dynamic from "next/dynamic";
import { useId } from "react";
import { formatDollars } from "@/src/finance/format";

// Loaded in the browser only, after the fields work: recharts draws nothing on the server
// anyway. The placeholder holds the chart's height, so the page doesn't shift when it arrives.
const SeriesChart = dynamic(
  () => import("./series-chart").then((module) => module.SeriesChart),
  { ssr: false, loading: () => <div aria-hidden="true" className="h-64" /> },
);

type Series = {
  key: string;
  label: string;
  // A theme token, such as "var(--chart-1)": the area's fill.
  color: string;
  // An ink line along the area's top, for the series the reader follows (R22: the areas differ
  // by more than color).
  line?: boolean;
};

type Row = {
  label: string;
  // One amount per series, in the series' order.
  values: readonly number[];
};

// A chart beside the table that is its equivalent (R22, KTD13). The chart is for the eye only
// (series-chart.tsx); the table carries every number, and scrolls sideways inside its own
// labelled region at 320px.
export function ChartAndTable({
  caption,
  rowHeader,
  series,
  rows,
}: {
  caption: string;
  rowHeader: string;
  series: readonly Series[];
  rows: readonly Row[];
}) {
  const captionId = useId();
  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.label, color: s.color }]),
  );
  const data = rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(series.map((s, i) => [s.key, row.values[i] ?? 0])),
  }));

  return (
    <div className="space-y-6">
      <SeriesChart config={config} data={data} series={series} />

      {/* A named section is a region landmark. It takes no tabIndex (Biome's
          noNoninteractiveTabindex): Chrome and Firefox let a keyboard focus a scroller that
          holds nothing focusable on their own. */}
      <section
        aria-labelledby={captionId}
        data-raised
        className="overflow-x-auto rounded-xl border-3 border-foreground bg-card"
      >
        <table className="w-full font-extrabold text-base tabular-nums">
          <caption id={captionId} className="px-4 py-3 text-left">
            {caption}
          </caption>
          <thead>
            <tr className="bg-foreground text-card">
              <th scope="col" className="px-4 py-2 text-left">
                {rowHeader}
              </th>
              {series.map((s) => (
                <th key={s.key} scope="col" className="px-4 py-2 text-right">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="even:bg-muted">
                <th scope="row" className="px-4 py-2 text-left">
                  {row.label}
                </th>
                {row.values.map((value, i) => (
                  <td
                    key={series[i]?.key ?? i}
                    className="px-4 py-2 text-right"
                  >
                    {formatDollars(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
