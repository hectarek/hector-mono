import {
  type AmountUnit,
  amountText,
  shownNumber,
  unitFrom,
} from "@/app/_components/calculator/amount-unit";
import {
  MORTGAGE_EXAMPLE,
  RENT_OR_BUY_EXAMPLE,
} from "@/src/finance/assumptions";
import { downFromPercent } from "@/src/finance/mortgage";
import { checkField, type FieldRule } from "@/src/finance/parse";
import {
  type FilingStatus,
  LONGEST_STAY,
  RENT_OR_BUY_PURPOSE,
  type RentOrBuyInput,
} from "@/src/finance/rent-or-buy";

// What the rent-or-buy calculator's fields hold, how they're read, and how they go into a shared
// link and come back out of one. Pure, so it's tested without a page (tests/finance).

export type LoanTerm = 15 | 30;

export const LOAN_TERMS: readonly LoanTerm[] = [30, 15];

// Every field the reader can type in, in the page's order: what's shown first, then the three
// groups under "Change the assumptions".
const RULES = {
  rent: { unit: "dollars", noun: "a monthly rent" },
  price: {
    unit: "dollars",
    noun: "a home price",
    range: { min: 1, max: 100_000_000 },
  },
  down: {
    unit: "percent",
    noun: "a down payment",
    range: { min: 0, max: 100 },
  },
  rate: { unit: "percent", noun: "an interest rate" },
  stay: {
    unit: "years",
    noun: "how long you'd stay",
    range: { min: 1, max: LONGEST_STAY },
  },
  deposit: { unit: "months", noun: "a security deposit" },
  rentersInsurance: { unit: "dollars", noun: "renter's insurance" },
  broker: { unit: "percent", noun: "a broker fee" },
  rentGrowth: { unit: "percent", noun: "a rent increase" },
  closing: {
    unit: "percent",
    noun: "closing costs",
    range: { min: 0, max: 10 },
  },
  tax: { unit: "percent", noun: "a property tax", range: { min: 0, max: 10 } },
  insurance: { unit: "dollars", noun: "home insurance" },
  hoa: { unit: "dollars", noun: "an HOA fee" },
  utilities: { unit: "dollars", noun: "extra utilities" },
  maintenance: {
    unit: "percent",
    noun: "maintenance",
    range: { min: 0, max: 10 },
  },
  selling: {
    unit: "percent",
    noun: "selling costs",
    range: { min: 0, max: 15 },
  },
  homeGrowth: { unit: "percent", noun: "home growth" },
  pmi: { unit: "percent", noun: "a PMI rate", range: { min: 0, max: 5 } },
  bracket: {
    unit: "percent",
    noun: "a tax bracket",
    range: { min: 0, max: 50 },
  },
  otherDeductions: { unit: "dollars", noun: "your other deductions" },
  gains: {
    unit: "percent",
    noun: "a capital gains tax",
    range: { min: 0, max: 30 },
  },
  investReturn: { unit: "percent", noun: "a rate of return" },
  inflation: { unit: "percent", noun: "inflation" },
} as const satisfies Record<string, FieldRule>;

export type FieldName = keyof typeof RULES;

const FIELD_ORDER = Object.keys(RULES) as FieldName[];

export type RentOrBuyForm = {
  text: Record<FieldName, string>;
  downUnit: AmountUnit;
  term: LoanTerm;
  filing: FilingStatus;
};

// A field's rule; the down payment's depends on its unit.
export function ruleFor(name: FieldName, form: RentOrBuyForm): FieldRule {
  if (name === "down" && form.downUnit === "dollars") {
    return { unit: "dollars", noun: "a down payment" };
  }
  return RULES[name];
}

const example = RENT_OR_BUY_EXAMPLE;

// The prerendered page shows this example's result (R18, KTD12).
export const EXAMPLE_FORM: RentOrBuyForm = {
  text: {
    rent: shownNumber(example.rent.value),
    price: shownNumber(MORTGAGE_EXAMPLE.price.value),
    down: String(MORTGAGE_EXAMPLE.downPercent.value),
    rate: String(MORTGAGE_EXAMPLE.rate.value),
    stay: String(example.stay.value),
    deposit: String(example.depositMonths.value),
    rentersInsurance: String(example.rentersInsurance.value),
    broker: String(example.broker.value),
    rentGrowth: String(example.rentGrowth.value),
    closing: String(MORTGAGE_EXAMPLE.closing.value),
    tax: String(MORTGAGE_EXAMPLE.taxPercent.value),
    insurance: shownNumber(MORTGAGE_EXAMPLE.insurance.value),
    hoa: String(MORTGAGE_EXAMPLE.hoa.value),
    utilities: String(example.utilities.value),
    maintenance: String(example.maintenance.value),
    selling: String(example.selling.value),
    homeGrowth: String(example.homeGrowth.value),
    pmi: String(MORTGAGE_EXAMPLE.pmi.value),
    bracket: String(example.bracket.value),
    otherDeductions: String(example.otherDeductions.value),
    gains: String(example.gains.value),
    investReturn: String(example.investReturn.value),
    inflation: String(example.inflation.value),
  },
  downUnit: "percent",
  term: 30,
  filing: "single",
};

export type Reading =
  | { ok: true; input: RentOrBuyInput }
  | { ok: false; problem: string; field: FieldName };

// The form's inputs, or the first field's fix. A down payment above the price is a fix too,
// never a negative loan.
export function readForm(form: RentOrBuyForm): Reading {
  const values = new Map<FieldName, number>();
  for (const name of FIELD_ORDER) {
    const check = checkField(
      ruleFor(name, form),
      form.text[name],
      RENT_OR_BUY_PURPOSE,
    );
    if (!check.ok) return { ok: false, problem: check.problem, field: name };
    values.set(name, check.value ?? 0);
  }
  const value = (name: FieldName) => values.get(name) ?? 0;
  const percent = (name: FieldName) => value(name) / 100;
  const price = value("price");
  const down =
    form.downUnit === "percent"
      ? downFromPercent(price, value("down"))
      : value("down");
  if (down > price) {
    return {
      ok: false,
      problem: `Enter a down payment no more than the home's price ${RENT_OR_BUY_PURPOSE}`,
      field: "down",
    };
  }
  return {
    ok: true,
    input: {
      rent: value("rent"),
      depositMonths: value("deposit"),
      rentersInsurance: value("rentersInsurance"),
      brokerRate: percent("broker"),
      rentGrowth: percent("rentGrowth"),
      home: {
        price,
        down,
        rate: percent("rate"),
        years: form.term,
        // Only the schedule's dates use it, and this page shows none.
        start: MORTGAGE_EXAMPLE.start,
        // As /mortgage works it out, so one house has one tax to the cent.
        taxYearly: (price * value("tax")) / 100,
        insuranceYearly: value("insurance"),
        hoaMonthly: value("hoa"),
        pmiRate: percent("pmi"),
        closingRate: percent("closing"),
      },
      utilities: value("utilities"),
      maintenanceRate: percent("maintenance"),
      sellingRate: percent("selling"),
      homeGrowth: percent("homeGrowth"),
      filing: form.filing,
      taxBracket: percent("bracket"),
      otherDeductions: value("otherDeductions"),
      gainsRate: percent("gains"),
      investReturn: percent("investReturn"),
      inflation: percent("inflation"),
      stay: value("stay"),
    },
  };
}

// Switching the down payment between dollars and a percent of the price keeps the same amount.
// When the price or the down payment can't be read, the typed text stays as it is.
export function switchDownUnit(
  form: RentOrBuyForm,
  to: AmountUnit,
): RentOrBuyForm {
  if (form.downUnit === to) return form;
  const switched = { ...form, downUnit: to };
  const price = checkField(RULES.price, form.text.price, RENT_OR_BUY_PURPOSE);
  const down = checkField(
    ruleFor("down", form),
    form.text.down,
    RENT_OR_BUY_PURPOSE,
  );
  if (!price.ok || !down.ok || !price.value) return switched;
  return {
    ...switched,
    text: {
      ...switched.text,
      down: amountText(to, price.value, down.value ?? 0),
    },
  };
}

// A shared link carries the fields after a #, so they never reach a server, and only when the
// reader taps Share (R25 as changed).
export function toHash(form: RentOrBuyForm): string {
  return new URLSearchParams({
    ...form.text,
    downIn: form.downUnit,
    term: String(form.term),
    filing: form.filing,
  }).toString();
}

// A form from a shared link's hash, over the example: a key it doesn't carry keeps the
// example's value. The fields are checked as typed ones are, so a broken value shows its fix.
export function fromHash(hash: string): RentOrBuyForm | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (!FIELD_ORDER.some((key) => params.has(key))) return null;
  const text = { ...EXAMPLE_FORM.text };
  for (const name of FIELD_ORDER) {
    const value = params.get(name);
    if (value !== null) text[name] = value.slice(0, 20);
  }
  const term = LOAN_TERMS.find((t) => String(t) === params.get("term"));
  const filing = params.get("filing");
  return {
    text,
    downUnit: unitFrom(params.get("downIn"), EXAMPLE_FORM.downUnit),
    term: term ?? EXAMPLE_FORM.term,
    filing:
      filing === "single" || filing === "joint" ? filing : EXAMPLE_FORM.filing,
  };
}
