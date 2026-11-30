import { describe, expect, it } from "bun:test";
import { allocateRounded } from "@/src/finance/format";
import {
  biweekly,
  describeMortgage,
  downFromPercent,
  formatSpan,
  type MortgageInput,
  monthlyPayment,
  mortgage,
  needsPmi,
} from "@/src/finance/mortgage";

// The worked examples in docs/finance-math.md, "A mortgage".
const BARE: MortgageInput = {
  price: 300_000,
  down: 0,
  rate: 0.065,
  years: 30,
  start: { month: 1, year: 2027 },
  taxYearly: 0,
  insuranceYearly: 0,
  hoaMonthly: 0,
  pmiRate: 0.007,
  closingRate: 0,
};

const PAGE: MortgageInput = {
  price: 350_000,
  down: 35_000,
  rate: 0.0721,
  years: 30,
  start: { month: 1, year: 2027 },
  taxYearly: 3_150,
  insuranceYearly: 2_470,
  hoaMonthly: 0,
  pmiRate: 0.007,
  closingRate: 0.03,
};

describe("the monthly payment", () => {
  it("is $1,896.20 on a $300,000 loan at 6.5% over 30 years", () => {
    expect(monthlyPayment(300_000, 0.065, 360)).toBe(1_896.2);
  });

  it("is exactly $1,000 on a $360,000 loan at 0% over 30 years", () => {
    expect(monthlyPayment(360_000, 0, 360)).toBe(1_000);
  });

  it("is $0 with no loan", () => {
    expect(monthlyPayment(0, 0.065, 360)).toBe(0);
  });
});

describe("the page's example", () => {
  const result = mortgage(PAGE);

  it("costs $2,792 a month, from parts that add up to it", () => {
    expect(result.loan).toBe(315_000);
    expect(result.payment).toBe(2_140.32);
    expect(result.pmi).toBe(183.75);
    expect(result.tax).toBe(262.5);
    expect(Math.round(result.monthly)).toBe(2_792);
    const parts = allocateRounded([
      result.payment,
      result.pmi,
      result.tax,
      result.insurance,
      result.hoa,
    ]);
    expect(parts.reduce((sum, part) => sum + part, 0)).toBe(2_792);
  });

  it("charges PMI for 118 months, 9 years and 10 months", () => {
    expect(result.pmiMonths).toBe(118);
    expect(formatSpan(result.pmiMonths)).toBe("9 years and 10 months");
    expect(result.totals.pmi).toBe(21_682.5);
  });

  it("lets you ask to drop PMI after payment 103, when the balance reaches 80% of the price", () => {
    expect(result.pmiAskAfter).toBe(103);
    expect(result.months[102]?.date).toEqual({ month: 7, year: 2035 });
    expect(result.months[102]?.balance).toBeLessThanOrEqual(280_000);
    expect(result.months[101]?.balance).toBeGreaterThan(280_000);
  });

  it("pays off in December 2056, and its interest is the schedule's, to the cent", () => {
    expect(result.payoff).toEqual({ month: 12, year: 2056 });
    expect(result.months).toHaveLength(360);
    expect(result.totals.interest).toBe(455_509.89);
    const scheduled = result.months.reduce((sum, row) => sum + row.interest, 0);
    expect(Math.round(scheduled * 100) / 100).toBe(455_509.89);
    expect(result.months.at(-1)?.balance).toBe(0);
  });

  it("needs $45,500 at closing, and $960,792.39 over the whole term", () => {
    expect(result.closing).toEqual({
      down: 35_000,
      costs: 10_500,
      cash: 45_500,
    });
    expect(result.totals.all).toBe(960_792.39);
  });

  it("groups its schedule by calendar year, ending at what's owed and the interest so far", () => {
    expect(result.years).toHaveLength(30);
    const first = result.years[0];
    expect(first?.year).toBe(2027);
    expect(first?.interest).toBe(
      Math.round(
        result.months.slice(0, 12).reduce((sum, row) => sum + row.interest, 0) *
          100,
      ) / 100,
    );
    expect(result.years.at(-1)?.balance).toBe(0);
    expect(result.years.at(-1)?.interestSoFar).toBe(455_509.89);
  });

  it("says it in one sentence", () => {
    expect(describeMortgage(PAGE, result)).toBe(
      "For a $350,000 home with 10% down at 7.21%, you'd pay about $2,792 a month.",
    );
  });

  it("every two weeks, pays off in 23 years and 7 months and saves $115,799.38 of interest", () => {
    const fast = biweekly(PAGE, result);
    expect(fast.payment).toBe(1_070.16);
    expect(fast.payments).toBe(612);
    expect(fast.months).toBe(283);
    expect(formatSpan(fast.months)).toBe("23 years and 7 months");
    expect(fast.interestSaved).toBe(115_799.38);
    expect(fast.monthsSaved).toBe(77);
  });
});

describe("PMI", () => {
  it("ends when the balance first reaches 78% of the price: month 135 with 5% down at 6.5%", () => {
    expect(mortgage({ ...BARE, down: 15_000 }).pmiMonths).toBe(135);
  });

  it("ends at the loan's midpoint when that comes first: month 180 with 0% down at 10%", () => {
    const late = mortgage({ ...BARE, rate: 0.1 });
    expect(late.pmiMonths).toBe(180);
    // 80% comes after the midpoint too, so there's nothing to ask for.
    expect(late.pmiAskAfter).toBeNull();
  });

  it("has nothing to ask for with 20% down", () => {
    expect(mortgage({ ...BARE, down: 60_000 }).pmiAskAfter).toBeNull();
  });

  it("ends by the 78% rule well before the midpoint on 15 years: month 38 with 10% down at 7%", () => {
    expect(
      mortgage({ ...BARE, down: 30_000, rate: 0.07, years: 15 }).pmiMonths,
    ).toBe(38);
  });

  it("compares in cents, so 20% of $163,840.01 needs none however it's typed", () => {
    expect(needsPmi(163_840.01, downFromPercent(163_840.01, 20))).toBe(false);
    expect(needsPmi(163_840.01, 32_768)).toBe(false);
    expect(needsPmi(163_840.01, 32_767.99)).toBe(true);
  });
});

describe("with the whole price paid up front", () => {
  const result = mortgage({
    ...PAGE,
    price: 300_000,
    down: 300_000,
    taxYearly: 2_700,
    hoaMonthly: 100,
  });

  it("has no loan, principal, interest or PMI, and no payoff", () => {
    expect(result.loan).toBe(0);
    expect(result.payment).toBe(0);
    expect(result.pmi).toBe(0);
    expect(result.months).toHaveLength(0);
    expect(result.payoff).toBeNull();
  });

  it("costs tax, insurance and HOA, and says so", () => {
    expect(Math.round(result.monthly)).toBe(531);
    expect(
      describeMortgage({ ...PAGE, price: 300_000, down: 300_000 }, result),
    ).toBe(
      "With the whole $300,000 paid up front there's no loan, so you'd pay about $531 a month in tax, insurance and HOA.",
    );
  });
});

describe("a span of months", () => {
  it("reads in years and months", () => {
    expect(formatSpan(1)).toBe("1 month");
    expect(formatSpan(12)).toBe("1 year");
    expect(formatSpan(180)).toBe("15 years");
    expect(formatSpan(135)).toBe("11 years and 3 months");
  });
});
