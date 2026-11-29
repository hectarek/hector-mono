import { MORTGAGE_EXAMPLE } from "@/src/finance/assumptions";
import {
  downFromPercent,
  MORTGAGE_PURPOSE,
  type MortgageInput,
} from "@/src/finance/mortgage";
import { checkField, type FieldRule } from "@/src/finance/parse";

// What the mortgage calculator's fields hold, how they're read, and how they go into a shared
// link and come back out of one. Pure, so it's tested without a page (tests/finance).

export type AmountUnit = "dollars" | "percent";

export type MortgageForm = {
  text: {
    price: string;
    down: string;
    rate: string;
    years: string;
    tax: string;
    insurance: string;
    pmi: string;
    hoa: string;
    closing: string;
  };
  downUnit: AmountUnit;
  taxUnit: AmountUnit;
  start: { month: number; year: number };
};

export type FieldName = keyof MortgageForm["text"];

// A home price of $0 would leave nothing to divide by: the down payment's share and the tax
// as a percent of the price.
const price: FieldRule = {
  unit: "dollars",
  noun: "a home price",
  range: { min: 1, max: 100_000_000 },
};

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

// The years the first payment can be in: the Year menu's list, and all a shared link may name.
// A constant list, so a prerender reads no clock.
export const START_YEARS = Array.from({ length: 21 }, (_, i) => 2025 + i);

// A field's rule, which for the down payment and the tax depends on its unit.
export function ruleFor(name: FieldName, form: MortgageForm): FieldRule {
  switch (name) {
    case "price":
      return price;
    case "down":
      return form.downUnit === "percent"
        ? {
            unit: "percent",
            noun: "a down payment",
            range: { min: 0, max: 100 },
          }
        : { unit: "dollars", noun: "a down payment" };
    case "rate":
      return { unit: "percent", noun: "an interest rate" };
    case "years":
      return { unit: "years", noun: "a loan term", range: { min: 1, max: 40 } };
    case "tax":
      return form.taxUnit === "percent"
        ? {
            unit: "percent",
            noun: "a property tax",
            range: { min: 0, max: 10 },
          }
        : { unit: "dollars", noun: "a property tax" };
    case "insurance":
      return { unit: "dollars", noun: "home insurance" };
    case "pmi":
      return { unit: "percent", noun: "a PMI rate", range: { min: 0, max: 5 } };
    case "hoa":
      return { unit: "dollars", noun: "an HOA fee" };
    case "closing":
      return {
        unit: "percent",
        noun: "closing costs",
        range: { min: 0, max: 10 },
      };
  }
}

const FIELD_ORDER: readonly FieldName[] = [
  "price",
  "down",
  "rate",
  "years",
  "tax",
  "insurance",
  "pmi",
  "hoa",
  "closing",
];

const shownNumber = (value: number) => value.toLocaleString("en-US");

// The prerendered page shows this example's result (R18, KTD12).
export const EXAMPLE_FORM: MortgageForm = {
  text: {
    price: shownNumber(MORTGAGE_EXAMPLE.price.value),
    down: String(MORTGAGE_EXAMPLE.downPercent.value),
    rate: String(MORTGAGE_EXAMPLE.rate.value),
    years: String(MORTGAGE_EXAMPLE.years.value),
    tax: String(MORTGAGE_EXAMPLE.taxPercent.value),
    insurance: shownNumber(MORTGAGE_EXAMPLE.insurance.value),
    pmi: String(MORTGAGE_EXAMPLE.pmi.value),
    hoa: String(MORTGAGE_EXAMPLE.hoa.value),
    closing: String(MORTGAGE_EXAMPLE.closing.value),
  },
  downUnit: "percent",
  taxUnit: "percent",
  start: MORTGAGE_EXAMPLE.start,
};

export type Reading =
  | { ok: true; input: MortgageInput }
  | { ok: false; problem: string; field: FieldName };

// The form's inputs, or the first field's fix. A down payment above the price is a fix too, never
// a negative loan (KTD9).
export function readForm(form: MortgageForm): Reading {
  const values = new Map<FieldName, number>();
  for (const name of FIELD_ORDER) {
    const check = checkField(
      ruleFor(name, form),
      form.text[name],
      MORTGAGE_PURPOSE,
    );
    if (!check.ok) return { ok: false, problem: check.problem, field: name };
    values.set(name, check.value ?? 0);
  }
  const value = (name: FieldName) => values.get(name) ?? 0;
  const homePrice = value("price");
  const down =
    form.downUnit === "percent"
      ? downFromPercent(homePrice, value("down"))
      : value("down");
  if (down > homePrice) {
    return {
      ok: false,
      problem: `Enter a down payment no more than the home's price ${MORTGAGE_PURPOSE}`,
      field: "down",
    };
  }
  return {
    ok: true,
    input: {
      price: homePrice,
      down,
      rate: value("rate") / 100,
      years: value("years"),
      start: form.start,
      taxYearly:
        form.taxUnit === "percent"
          ? (homePrice * value("tax")) / 100
          : value("tax"),
      insuranceYearly: value("insurance"),
      hoaMonthly: value("hoa"),
      pmiRate: value("pmi") / 100,
      closingRate: value("closing") / 100,
    },
  };
}

// Switching a field between dollars and a percent of the price keeps the same amount (U6). When
// the price or the field can't be read, the typed text stays as it is.
export function switchUnit(
  form: MortgageForm,
  name: "down" | "tax",
  to: AmountUnit,
): MortgageForm {
  const unitKey = name === "down" ? "downUnit" : "taxUnit";
  if (form[unitKey] === to) return form;
  const switched = { ...form, [unitKey]: to };
  const priceCheck = checkField(price, form.text.price, MORTGAGE_PURPOSE);
  const fieldCheck = checkField(
    ruleFor(name, form),
    form.text[name],
    MORTGAGE_PURPOSE,
  );
  if (!priceCheck.ok || !fieldCheck.ok || !priceCheck.value) return switched;
  const amount = fieldCheck.value ?? 0;
  // A percent keeps four decimals, so it reads back as the same dollar amount: $37,500 of
  // $425,000 is 8.8235%, where 8.82% would read back as $37,485.
  const text =
    to === "dollars"
      ? shownNumber(downFromPercent(priceCheck.value, amount))
      : String(Math.round((amount / priceCheck.value) * 1_000_000) / 10_000);
  return { ...switched, text: { ...switched.text, [name]: text } };
}

// A shared link carries the fields after a #, so they never reach a server, and only when the
// reader taps Share (R25 as changed).
export function toHash(form: MortgageForm): string {
  const params = new URLSearchParams({
    ...form.text,
    downIn: form.downUnit,
    taxIn: form.taxUnit,
    start: `${form.start.year}-${String(form.start.month).padStart(2, "0")}`,
  });
  return params.toString();
}

const unitFrom = (value: string | null, fallback: AmountUnit): AmountUnit =>
  value === "dollars" || value === "percent" ? value : fallback;

// A form from a shared link's hash, over the example: a key it doesn't carry keeps the
// example's value. The fields are checked as typed ones are, so a broken value shows its fix.
export function fromHash(hash: string): MortgageForm | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (![...FIELD_ORDER, "start"].some((key) => params.has(key))) return null;
  const text = { ...EXAMPLE_FORM.text };
  for (const name of FIELD_ORDER) {
    const value = params.get(name);
    if (value !== null) text[name] = value.slice(0, 20);
  }
  const [, year, month] =
    /^(\d{4})-(\d{2})$/.exec(params.get("start") ?? "") ?? [];
  const start =
    year &&
    month &&
    START_YEARS.includes(Number(year)) &&
    Number(month) >= 1 &&
    Number(month) <= 12
      ? { month: Number(month), year: Number(year) }
      : EXAMPLE_FORM.start;
  return {
    text,
    downUnit: unitFrom(params.get("downIn"), EXAMPLE_FORM.downUnit),
    taxUnit: unitFrom(params.get("taxIn"), EXAMPLE_FORM.taxUnit),
    start,
  };
}
