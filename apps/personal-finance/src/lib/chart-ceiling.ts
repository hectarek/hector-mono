// The y-axis of a calculator's chart tops out at the first of these round amounts the data fits
// under, and stays there as a field changes until the data outgrows it. A chart that rescaled on
// every change would keep the same shape whatever the reader did; with a ceiling that holds,
// putting in more makes the line visibly climb (R27).
const CEILINGS = [1, 2.5, 5]
  .flatMap((step) => [3, 4, 5, 6, 7, 8, 9].map((power) => step * 10 ** power))
  .sort((a, b) => a - b);

export function chartCeiling(largest: number): number {
  return CEILINGS.find((ceiling) => ceiling >= largest) ?? largest;
}

// Round tick marks up to a ceiling: quarters of a 1 (250K steps up to 1M), fifths of a 2.5 or a
// 5 (50K steps up to 250K, 100K steps up to 500K).
export function chartTicks(ceiling: number): number[] {
  const parts = String(ceiling).startsWith("1") ? 4 : 5;
  return Array.from({ length: parts + 1 }, (_, i) => (ceiling / parts) * i);
}

const STEPS = [1, 2, 2.5, 5]
  .flatMap((step) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((p) => step * 10 ** p))
  .sort((a, b) => a - b);

// The ticks of a second scale, on the right, whose marks fall on the first scale's gridlines:
// the smallest round step that, taken once for each of the first scale's parts, reaches the
// largest value. A mortgage's balance, beside its yearly payments.
export function alignedTicks(largest: number, parts: number): number[] {
  const step = STEPS.find((s) => s * parts >= largest) ?? largest / parts;
  return Array.from({ length: parts + 1 }, (_, i) => step * i);
}
