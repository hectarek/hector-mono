import { formatDollars } from "@/src/finance/format";

// A chart's colours are the theme's five (R22: every part also has its name). The classes are
// written out so Tailwind sees them.
export type ChartTone = 1 | 2 | 3 | 4 | 5;

const FILL: Record<ChartTone, string> = {
  1: "bg-chart-1",
  2: "bg-chart-2",
  3: "bg-chart-3",
  4: "bg-chart-4",
  5: "bg-chart-5",
};

export type Series = {
  key: string;
  label: string;
  tone: ChartTone;
  // A bar a year, stacked with the chart's other bars; a band, stacked with the chart's other
  // bands (the walkthrough's growth slides); or a line with a point a year.
  kind: "bar" | "area" | "line";
  // A line drawn dotted, told apart from a solid one by more than colour.
  dotted?: boolean;
  // A cream line with an ink edge, which reads over the bars: a mortgage's balance.
  cased?: boolean;
  // A line on the right-hand scale, when its amounts are far larger than the bars'.
  right?: boolean;
};

export type ReadoutLine = {
  label: string;
  amount: number;
  // The series it stands for, whose swatch it shows.
  series?: string;
  // A rule above it, such as before a year's total.
  rule?: boolean;
};

// One year's numbers (U16): the laptop's tooltip, the phone's strip under the chart, and what a
// screen reader hears as the keyboard moves from year to year.
export type Readout = {
  title: string;
  lines: readonly ReadoutLine[];
  note?: string;
};

export function readoutText(readout: Readout): string {
  const lines = readout.lines
    .map((line) => `${line.label} ${formatDollars(line.amount)}`)
    .join(", ");
  return `${readout.title}: ${lines}.${readout.note ? ` ${readout.note}` : ""}`;
}

function Swatch({ series }: { series: Series }) {
  if (series.kind !== "line") {
    return (
      <span
        aria-hidden="true"
        className={`size-3.5 shrink-0 rounded-sm ${FILL[series.tone]}`}
      />
    );
  }
  if (series.cased) {
    return (
      <span
        aria-hidden="true"
        className="h-2 w-6 shrink-0 rounded-full border-2 border-foreground bg-card"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={
        series.dotted
          ? "w-6 shrink-0 border-foreground border-t-4 border-dotted"
          : "w-6 shrink-0 border-foreground border-t-4"
      }
    />
  );
}

// The chart's key: each series' swatch and name, so no colour carries meaning alone (R22).
function ChartKey({ series }: { series: readonly Series[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 font-semibold text-base">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <Swatch series={s} />
          {s.label}
          {s.right && " (right scale)"}
        </li>
      ))}
    </ul>
  );
}

// Above the chart from 1024px, under it on a phone: its title, which states what it shows (the
// design system's chart rule), and its key.
export function ChartCaption({
  title,
  series,
  hint = "Tap a year for its numbers.",
}: {
  title: string;
  series: readonly Series[];
  // What a phone's reader can tap for.
  hint?: string;
}) {
  return (
    <div className="space-y-1 lg:flex lg:items-baseline lg:justify-between lg:gap-6 lg:space-y-0">
      <p className="font-extrabold">
        {title}
        <span className="font-normal text-base text-muted-foreground lg:hidden">
          {" "}
          {hint}
        </span>
      </p>
      <ChartKey series={series} />
    </div>
  );
}

// A readout's lines: in one column with each amount at the line's end (the tooltip), or in two
// with each label over its amount (the phone's strip, where long labels would wrap).
export function ReadoutLines({
  readout,
  series,
  columns,
}: {
  readout: Readout;
  series: readonly Series[];
  columns: 1 | 2;
}) {
  if (columns === 2) {
    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {readout.lines.map((line) => {
          const s = series.find((each) => each.key === line.series);
          return (
            <div key={line.label} className="flex items-start gap-2">
              {s && (
                <span className="mt-1 flex">
                  <Swatch series={s} />
                </span>
              )}
              <div>
                <dt className="text-sm leading-tight">{line.label}</dt>
                <dd className="font-extrabold font-heading text-lg leading-tight tabular-nums">
                  {formatDollars(line.amount)}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
    );
  }
  return (
    <dl className="flex flex-col gap-1">
      {readout.lines.map((line) => {
        const s = series.find((each) => each.key === line.series);
        return (
          <div
            key={line.label}
            className={
              line.rule
                ? "flex items-center gap-2 border-border border-t-2 pt-1"
                : "flex items-center gap-2"
            }
          >
            {s && <Swatch series={s} />}
            <dt className="flex-1">{line.label}</dt>
            <dd className="font-extrabold tabular-nums">
              {formatDollars(line.amount)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
