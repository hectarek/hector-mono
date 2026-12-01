import { UNITS, type Unit } from "./ingredient-line";

// The one place the app converts units (docs/ux-plan.md D108). Code does every conversion and
// sum, so one list adds up the same way every time; an AI only supplies what code can't know
// about an ingredient (how a clove or a bunch compares with a spoon or a weight), kept on the
// catalog as its `conversions`.

export type Dimension = "volume" | "weight";

// Each measure in its dimension's base unit: millilitres for volume, grams for weight. US
// customary measures, exact by definition (NIST Handbook 44, Appendix C).
const MEASURES: Partial<Record<Unit, { dimension: Dimension; base: number }>> =
  {
    tsp: { dimension: "volume", base: 4.92892159375 },
    tbsp: { dimension: "volume", base: 14.78676478125 },
    "fl-oz": { dimension: "volume", base: 29.5735295625 },
    cup: { dimension: "volume", base: 236.5882365 },
    pint: { dimension: "volume", base: 473.176473 },
    ml: { dimension: "volume", base: 1 },
    l: { dimension: "volume", base: 1000 },
    oz: { dimension: "weight", base: 28.349523125 },
    lb: { dimension: "weight", base: 453.59237 },
    g: { dimension: "weight", base: 1 },
    kg: { dimension: "weight", base: 1000 },
  };

// A unit, or "each" for an amount with none ("2 onions"). Pinch, dash and the package units
// (clove, bunch, can…) have no fixed size, so only an ingredient's own conversions convert them.
export type AmountUnit = Unit | "each";
export const AMOUNT_UNITS = [
  ...UNITS,
  "each",
] as const satisfies readonly AmountUnit[];

export type Amount = { quantity: number; unit: AmountUnit };

// What one of a unit is in an ingredient's shopping unit, from the catalog: for garlic bought
// by the head, { clove: 0.1, tsp: 0.05 } (a clove is a tenth of a head).
export type Conversions = Partial<Record<AmountUnit, number>>;

export function dimensionOf(unit: AmountUnit): Dimension | null {
  return unit === "each" ? null : (MEASURES[unit]?.dimension ?? null);
}

// The largest of these measures (a cup over a tablespoon, a pound over an ounce), or null when
// any of them isn't a volume or a weight, or they aren't all the same one.
export function largestMeasure(units: AmountUnit[]): Unit | null {
  let largest: Unit | null = null;
  for (const unit of units) {
    if (unit === "each") return null;
    const measure = MEASURES[unit];
    if (!measure) return null;
    if (largest === null) {
      largest = unit;
      continue;
    }
    const current = MEASURES[largest];
    if (!current || current.dimension !== measure.dimension) return null;
    if (measure.base > current.base) largest = unit;
  }
  return largest;
}

// `quantity` of `from` in `to`, when both measure the same thing; null otherwise.
export function convert(
  quantity: number,
  from: AmountUnit,
  to: AmountUnit,
): number | null {
  if (from === to) return quantity;
  if (from === "each" || to === "each") return null;
  const a = MEASURES[from];
  const b = MEASURES[to];
  if (!a || !b || a.dimension !== b.dimension) return null;
  return (quantity * a.base) / b.base;
}

// One amount in `shopping`, the unit its ingredient is bought in and its conversions are in:
// directly when the units measure the same thing, else through a conversion for its own unit,
// or for one it converts to (tablespoons through a conversion for cups). Null when nothing
// says how.
export function amountIn(
  { quantity, unit }: Amount,
  shopping: AmountUnit,
  conversions: Conversions = {},
): number | null {
  const direct = convert(quantity, unit, shopping);
  if (direct !== null) return direct;
  const own = conversions[unit];
  if (own !== undefined) return quantity * own;
  for (const [known, factor] of Object.entries(conversions) as [
    AmountUnit,
    number,
  ][]) {
    const inKnown = convert(quantity, unit, known);
    if (inKnown !== null) return inKnown * factor;
  }
  return null;
}

// Every amount added up in `shopping`, or null if any of them can't be converted: then the
// item's rows stay apart rather than add up wrong.
export function sumInto(
  amounts: Amount[],
  shopping: AmountUnit,
  conversions: Conversions = {},
): number | null {
  let total = 0;
  for (const amount of amounts) {
    const converted = amountIn(amount, shopping, conversions);
    if (converted === null) return null;
    total += converted;
  }
  return total;
}
