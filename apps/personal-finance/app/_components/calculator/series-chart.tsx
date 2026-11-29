"use client";

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
} from "@repo/ui/components/chart";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { formatCompactDollars } from "@/src/finance/format";

type ChartSeries = { key: string; line?: boolean };

// The areas of a ChartAndTable (the design system's GrowthChart), in a file of their own so
// recharts (about 146 KB compressed) loads only once the page's fields are working. Areas overlap
// rather than stack: list the series smallest first, and the largest is drawn first, behind.
// The plot sits on glass, with an ink baseline. For the eye only: hidden from screen readers,
// with no focus stop (recharts 3.11 turns its keyboard layer on by default) and no animation,
// since a calculator redraws on every keystroke. Points join in straight lines, unsmoothed.
export function SeriesChart({
  config,
  data,
  series,
}: {
  config: ChartConfig;
  data: readonly Record<string, string | number>[];
  series: readonly ChartSeries[];
}) {
  return (
    <ChartContainer
      config={config}
      aria-hidden="true"
      className="aspect-auto h-64 w-full"
    >
      <AreaChart
        data={[...data]}
        accessibilityLayer={false}
        margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} fill="var(--pf-glass)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: "var(--foreground)", strokeWidth: 3 }}
        />
        <YAxis
          tickFormatter={formatCompactDollars}
          tickLine={false}
          axisLine={false}
          width={56}
        />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent />} />
        {[...series].reverse().map((s) => (
          <Area
            key={s.key}
            dataKey={s.key}
            type="linear"
            fill={`var(--color-${s.key})`}
            fillOpacity={1}
            stroke={s.line ? "var(--foreground)" : "none"}
            strokeWidth={4}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}
