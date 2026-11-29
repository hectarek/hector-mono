import { formatDollars, formatPercent } from "./format";

export type FieldUnit = "dollars" | "percent" | "years" | "months";

type Reading =
  | { kind: "missing" }
  | { kind: "invalid" }
  // A comma that isn't between thousands in a dollar or years field, such as 150,75 (R15).
  | { kind: "misplaced-comma" }
  | { kind: "number"; value: number };

// US thousands grouping: 1,500 or $1,234,567.50, with a comma before every third digit.
const GROUPED = /^\d{1,3}(,\d{3})+(\.\d*)?$/;

// One parser for every field (KTD12). It drops $, % and spaces. A comma then depends on the
// field: in dollars and years it separates thousands, US style, and anywhere else it's a
// mistake to name rather than guess at (150,75 isn't 15,075); in a percent it's a decimal point,
// since a phone set to a comma-decimal language shows only a comma on its decimal keypad.
// Empty is missing, never 0. Only plain digits with one decimal point count, so `1e3` and
// `0x10` are invalid rather than read as JavaScript would.
export function parseField(text: string, unit: FieldUnit): Reading {
  const bare = text.replace(/[\s$%]/g, "");
  if (bare === "") return { kind: "missing" };
  if (unit !== "percent" && bare.includes(",") && !GROUPED.test(bare)) {
    return { kind: "misplaced-comma" };
  }
  const plain =
    unit === "percent" ? bare.replaceAll(",", ".") : bare.replaceAll(",", "");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(plain)) return { kind: "invalid" };
  return { kind: "number", value: Number(plain) };
}

// The range every field of a unit takes (R15). Years and months are whole.
const RANGES: Record<FieldUnit, { min: number; max: number }> = {
  dollars: { min: 0, max: 100_000_000 },
  percent: { min: 0, max: 25 },
  years: { min: 0, max: 80 },
  months: { min: 0, max: 12 },
};

const WHOLE: ReadonlySet<FieldUnit> = new Set(["years", "months"]);

export type FieldRule = {
  unit: FieldUnit;
  // What the field asks for, as its message says it: "a deposit", "a yearly return".
  noun: string;
  // An optional field may be left empty.
  optional?: true;
  // A narrower range than its unit's, such as a loan term of 1 to 40 years.
  range?: { min: number; max: number };
};

type FieldCheck =
  | { ok: true; value: number | null }
  | { ok: false; problem: string };

// A field's value, or the message that names its fix (R16): "Enter a deposit to see what it
// grows to". `purpose` is the calculator's end of that sentence.
export function checkField(
  rule: FieldRule,
  text: string,
  purpose: string,
): FieldCheck {
  const reading = parseField(text, rule.unit);
  if (reading.kind === "missing") {
    return rule.optional
      ? { ok: true, value: null }
      : { ok: false, problem: `Enter ${rule.noun} ${purpose}` };
  }
  if (reading.kind === "misplaced-comma") {
    return {
      ok: false,
      problem: `Enter ${rule.noun} with commas only between thousands, and a period for cents, ${purpose}`,
    };
  }
  if (reading.kind === "invalid") {
    return { ok: false, problem: `Enter ${rule.noun} as a number ${purpose}` };
  }
  const { min, max } = rule.range ?? RANGES[rule.unit];
  const whole = !WHOLE.has(rule.unit) || Number.isInteger(reading.value);
  if (reading.value < min || reading.value > max || !whole) {
    return {
      ok: false,
      problem: `Enter ${rule.noun} from ${rangeText(rule)}`,
    };
  }
  return { ok: true, value: reading.value };
}

// "$0 to $100,000,000", "0% to 25%", "0 to 80, in whole years", "0 to 12, in whole months".
export function rangeText(rule: FieldRule): string {
  const { unit } = rule;
  const { min, max } = rule.range ?? RANGES[unit];
  if (unit === "dollars")
    return `${formatDollars(min)} to ${formatDollars(max)}`;
  if (unit === "percent")
    return `${formatPercent(min)} to ${formatPercent(max)}`;
  return `${min} to ${max}, in whole ${unit}`;
}
