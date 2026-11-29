import { cn } from "@repo/ui/lib/utils";
import type { ReactNode } from "react";
import { formatDollars } from "@/src/finance/format";

// Everything under the headline sentence: the parts, the chart and the table. While a field
// is empty or out of range it keeps its height, so the page doesn't jump, but hides its
// numbers (visibility: hidden), so no stale figure can be seen or read (R16, KTD12).
export function ResultBody({
  hidden,
  children,
}: {
  hidden: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-8", hidden && "invisible")}>{children}</div>
  );
}

type Part = { label: string; amount: number };

// How the total is built (R14, D7), as stats: each part in a well, and the total raised on green
// across the row (the design system's GrowthChart stats). The amounts are whole dollars that already add up to the
// total (roundedGrowth, or allocateRounded for more parts), so the sum shown here is the total
// the sentence states.
export function ResultParts({
  parts,
  totalLabel,
}: {
  parts: readonly Part[];
  totalLabel: string;
}) {
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  return (
    <dl className="grid grid-cols-2 gap-3">
      {parts.map((part, index) => (
        <div
          key={part.label}
          className="flex flex-col justify-between gap-1 rounded-xl bg-muted px-4 pt-3 pb-2"
        >
          <dt className="text-base leading-snug">{part.label}</dt>
          <dd data-type="amount-lg">
            {index > 0 && (part.amount < 0 ? "− " : "+ ")}
            {formatDollars(Math.abs(part.amount))}
          </dd>
        </div>
      ))}
      <div
        data-field="green"
        data-raised
        className="col-span-full flex flex-col gap-1 rounded-xl px-4 pt-3 pb-2"
      >
        <dt className="text-base leading-snug">{totalLabel}</dt>
        <dd data-type="amount-hero">= {formatDollars(total)}</dd>
      </div>
    </dl>
  );
}
