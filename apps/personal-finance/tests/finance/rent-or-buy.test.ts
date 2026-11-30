import { describe, expect, it } from "bun:test";
import { mortgage } from "@/src/finance/mortgage";
import {
  cheaperToBuy,
  describeBreakEven,
  describeRentOrBuy,
  type RentOrBuyInput,
  rentOrBuy,
  STANDARD_DEDUCTION,
} from "@/src/finance/rent-or-buy";

// docs/finance-math.md, Example 15: NerdWallet's own example, with its closing costs ($10,800,
// 3% of the loan) given as the same dollars, 2.7% of the price.
const NERDWALLET: RentOrBuyInput = {
  rent: 2_300,
  depositMonths: 1,
  rentersInsurance: 15,
  brokerRate: 0,
  rentGrowth: 0.03,
  home: {
    price: 400_000,
    down: 40_000,
    rate: 0.0736,
    years: 30,
    start: { month: 1, year: 2027 },
    taxYearly: 4_000,
    insuranceYearly: 2_000,
    hoaMonthly: 0,
    pmiRate: 0.006,
    closingRate: 0.027,
  },
  utilities: 100,
  maintenanceRate: 0.03,
  sellingRate: 0.04,
  homeGrowth: 0.045,
  filing: "single",
  taxBracket: 0.22,
  otherDeductions: 0,
  gainsRate: 0.15,
  investReturn: 0.06,
  inflation: 0.03,
  stay: 4,
};

// NerdWallet itemizes every buyer's interest and property tax: other deductions at the standard
// deduction give its rule.
const ITEMIZING = {
  ...NERDWALLET,
  otherDeductions: STANDARD_DEDUCTION.single,
};

// Example 16: the page's example, the mortgage page's home against $2,000 a month in rent, with
// upkeep at 1% of the price.
const PAGE: RentOrBuyInput = {
  ...NERDWALLET,
  rent: 2_000,
  home: {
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
  },
  maintenanceRate: 0.01,
  stay: 7,
};

// NerdWallet shows whole dollars, so its figures are matched to the dollar.
const dollars = (amount: number) => Math.round(amount);

const at = (input: RentOrBuyInput, years: number) => {
  const stay = rentOrBuy(input).stays[years - 1];
  if (!stay) throw new Error(`No stay of ${years} years`);
  return stay;
};

describe("rent or buy, against NerdWallet's own example", () => {
  it("matches every row of renting at 1, 4, 10 and 30 years", () => {
    const published = [
      { years: 1, along: 27_780, earned: 781, total: 28_561 },
      { years: 4, along: 116_221, earned: 12_833, total: 118_103 },
      { years: 10, along: 318_467, earned: 95_245, total: 317_075 },
      { years: 30, along: 1_321_645, earned: 1_641_350, total: 1_257_336 },
    ];
    for (const row of published) {
      const { rent } = at(NERDWALLET, row.years);
      expect(rent.upfront).toBe(2_300);
      expect(dollars(rent.alongTheWay)).toBe(row.along);
      expect(dollars(rent.couldHaveEarned)).toBe(row.earned);
      expect(rent.back).toBe(2_300);
      expect(dollars(rent.total)).toBe(row.total);
    }
  });

  it("matches every row of buying at 1 and 4 years when every buyer itemizes", () => {
    // NerdWallet's figures, but at 1 year: NerdWallet taxes no gain on a sale within a year, and
    // this page taxes the $1,280 gain at the 22% bracket, $281.60 less back (KTD10, rule 6.4).
    const shortTermTax = 0.22 * (400_000 * 1.045 * 0.96 - 400_000);
    expect(shortTermTax).toBeCloseTo(281.6, 2);
    const published = [
      {
        years: 1,
        along: 51_153,
        earned: 3_720,
        savings: 6_684,
        back: 44_409,
        total: 54_580,
      },
      {
        years: 4,
        along: 207_403,
        earned: 31_075,
        savings: 26_376,
        back: 113_208,
        total: 136_992,
      },
    ];
    for (const row of published) {
      const { buy } = at(ITEMIZING, row.years);
      expect(buy.upfront).toBe(50_800);
      expect(dollars(buy.alongTheWay)).toBe(row.along);
      expect(dollars(buy.couldHaveEarned)).toBe(row.earned);
      expect(dollars(buy.taxSavings)).toBe(row.savings);
      expect(dollars(buy.back)).toBe(row.back);
      expect(dollars(buy.total)).toBe(row.total);
    }
  });

  it("gives NerdWallet's headline when every buyer itemizes", () => {
    const result = rentOrBuy(ITEMIZING);
    expect(describeRentOrBuy(result)).toBe(
      "Renting costs $18,889 less over 4 years, about $394 a month.",
    );
    expect(describeBreakEven(result)).toBe(
      "Buying costs less if you stay 11 years or longer.",
    );
  });

  it("counts only the deductions above the standard one when there are no others", () => {
    expect(dollars(at(NERDWALLET, 4).buy.taxSavings)).toBe(11_558);
    expect(rentOrBuy(NERDWALLET).buyingCostsLess).toEqual([]);
  });

  it("taxes the gain on the home, not the cash back", () => {
    // NerdWallet's $1,259,972 taxes the cash back above $250,000; the gain's tax is $60,000 less.
    expect(dollars(at(NERDWALLET, 30).buy.back)).toBe(1_319_972);
  });

  it("ends PMI at 78% of the price, as /mortgage does", () => {
    // 24 more months of PMI at $180 than NerdWallet's yearly check at 80%.
    expect(dollars(at(NERDWALLET, 10).buy.alongTheWay)).toBe(533_781);
  });
});

describe("rent or buy, the page's example", () => {
  it("matches the worked figures at 1, 7 and 30 years, to the cent", () => {
    const one = at(PAGE, 1);
    expect(one.rent.total).toBeCloseTo(24_859.59, 2);
    expect(one.buy.upfront).toBe(45_500);
    expect(one.buy.alongTheWay).toBeCloseTo(38_208.84, 2);
    expect(one.buy.couldHaveEarned).toBeCloseTo(3_243.05, 2);
    expect(one.buy.taxSavings).toBeCloseTo(2_125.48, 2);
    // Sold within a year, the $1,120 gain is taxed at the 22% bracket: $246.40.
    expect(one.buy.back).toBeCloseTo(38_946.16, 2);
    expect(one.buy.total).toBeCloseTo(45_880.25, 2);

    const seven = at(PAGE, 7);
    expect(seven.rent.total).toBeCloseTo(186_277.04, 2);
    expect(seven.buy.total).toBeCloseTo(175_512.85, 2);

    const thirty = at(PAGE, 30);
    expect(thirty.rent.total).toBeCloseTo(1_094_394.77, 2);
    expect(thirty.buy.total).toBeCloseTo(871_379.9, 2);
  });

  it("says which costs less, by how much a month, and from when buying does", () => {
    const result = rentOrBuy(PAGE);
    expect(describeRentOrBuy(result)).toBe(
      "Buying costs $10,764 less over 7 years, about $128 a month.",
    );
    expect(describeBreakEven(result)).toBe(
      "Buying costs less if you stay 6 years or longer.",
    );
  });

  it("starts the first month at /mortgage's monthly total, plus utilities and upkeep", () => {
    const loan = mortgage(PAGE.home);
    const upkeep = (PAGE.maintenanceRate * PAGE.home.price) / 12;
    const firstMonth = at(PAGE, 1).buy.alongTheWay / 12;
    // PMI and the loan's payment are the same every month of year one, so the first month is
    // the year's average.
    expect(firstMonth).toBeCloseTo(loan.monthly + PAGE.utilities + upkeep, 2);
  });
});

describe("rent or buy's tax savings", () => {
  it("are zero while interest and property tax stay under the standard deduction", () => {
    const small = {
      ...PAGE,
      home: { ...PAGE.home, price: 100_000, down: 90_000, taxYearly: 900 },
    };
    expect(at(small, 1).buy.taxSavings).toBe(0);
  });

  it("use the deduction for a married couple filing jointly, twice a single filer's", () => {
    expect(STANDARD_DEDUCTION.joint).toBe(2 * STANDARD_DEDUCTION.single);
    const joint = at({ ...PAGE, filing: "joint" }, 1).buy.taxSavings;
    // Year one's $22,611.28 of interest and $3,150 of tax come to less than $32,200.
    expect(joint).toBe(0);
  });
});

describe("rent or buy's money back", () => {
  it("owes no capital gains tax on a home sold for what was paid, however much was put down", () => {
    const cash = {
      ...PAGE,
      home: { ...PAGE.home, price: 1_000_000, down: 1_000_000 },
      homeGrowth: 0,
      sellingRate: 0,
    };
    expect(at(cash, 30).buy.back).toBe(1_000_000);
  });

  it("taxes a sale within a year at the bracket, with no tax-free part", () => {
    const rising = { ...PAGE, homeGrowth: 0.1 };
    const owed = mortgage(PAGE.home).months[11]?.balance ?? 0;
    // $385,000 less 4% selling costs is $369,600: a $19,600 gain, taxed at 22%.
    expect(at(rising, 1).buy.back).toBeCloseTo(369_600 - owed - 4_312, 2);
  });

  it("lets the gain go untaxed from 2 years, up to the exclusion", () => {
    const rising = { ...PAGE, homeGrowth: 0.1 };
    const owed = mortgage(PAGE.home).months[23]?.balance ?? 0;
    // $423,500 less $16,940 selling costs: a $56,560 gain, under the $250,000 exclusion.
    expect(at(rising, 2).buy.back).toBeCloseTo(423_500 - 16_940 - owed, 2);
  });

  it("pays nothing to a 15-year loan in years 16 to 20 of a stay", () => {
    const short = { ...PAGE, home: { ...PAGE.home, years: 15 } };
    const stays = rentOrBuy(short).stays;
    const yearCost = (years: number) =>
      (stays[years - 1]?.buy.alongTheWay ?? 0) -
      (stays[years - 2]?.buy.alongTheWay ?? 0);
    const raised = (year: number) => (1 + PAGE.inflation) ** (year - 1);
    for (const year of [16, 17, 18, 19, 20]) {
      const withoutLoan =
        PAGE.home.taxYearly +
        (PAGE.home.insuranceYearly +
          PAGE.utilities * 12 +
          PAGE.maintenanceRate * PAGE.home.price) *
          raised(year);
      expect(yearCost(year)).toBeCloseTo(withoutLoan, 6);
    }
  });
});

describe("which stays buying costs less for", () => {
  it("names a middle range when renting catches up again, and agrees with the headline", () => {
    // From the review: a 4% loan, an 8% return and 3% upkeep. Buying costs less for stays of 7 to 20
    // years; past 20, the tax on the gain and the return on renting's money catch up.
    const result = rentOrBuy({
      ...PAGE,
      home: { ...PAGE.home, rate: 0.04 },
      investReturn: 0.08,
      maintenanceRate: 0.03,
    });
    expect(result.buyingCostsLess).toEqual([{ from: 7, to: 20 }]);
    expect(describeRentOrBuy(result)).toStartWith("Buying costs");
    expect(describeBreakEven(result)).toBe(
      "Buying costs less only if you stay 7 to 20 years.",
    );
  });

  it("says buying costs less however long you stay when it's lower at every stay", () => {
    const result = rentOrBuy({ ...PAGE, rent: 6_000 });
    expect(result.buyingCostsLess).toEqual([{ from: 1, to: 30 }]);
    expect(describeBreakEven(result)).toBe(
      "Buying costs less however long you stay.",
    );
  });

  const totals = (pairs: readonly [number, number][]) =>
    pairs.map(([rent, buy], index) => ({
      years: index + 1,
      rent: { total: rent },
      buy: { total: buy },
    }));

  it("lists every run, and ends with the one that lasts", () => {
    const runs = cheaperToBuy(
      totals([
        [10, 9],
        [20, 21],
        [30, 31],
        [40, 39],
        [50, 45],
      ]),
    );
    expect(runs).toEqual([
      { from: 1, to: 1 },
      { from: 4, to: 5 },
    ]);
  });

  it("compares the totals in whole dollars, as the page shows them", () => {
    expect(
      cheaperToBuy(
        totals([
          [10.2, 9.9],
          [20, 19],
        ]),
      ),
    ).toEqual([{ from: 2, to: 2 }]);
  });

  it("words each kind of run", () => {
    const sentence = (runs: { from: number; to: number }[]) =>
      describeBreakEven({ ...rentOrBuy(PAGE), buyingCostsLess: runs });
    expect(sentence([])).toBe(
      "Buying doesn't cost less for any stay up to 30 years.",
    );
    expect(sentence([{ from: 11, to: 30 }])).toBe(
      "Buying costs less if you stay 11 years or longer.",
    );
    expect(sentence([{ from: 1, to: 5 }])).toBe(
      "Buying costs less only if you stay 5 years or less.",
    );
    expect(sentence([{ from: 3, to: 3 }])).toBe(
      "Buying costs less only if you stay exactly 3 years.",
    );
    expect(
      sentence([
        { from: 1, to: 2 },
        { from: 6, to: 9 },
        { from: 15, to: 30 },
      ]),
    ).toBe(
      "Buying costs less if you stay 2 years or less, 6 to 9 years or 15 years or longer.",
    );
  });

  it("says the two cost the same when their totals round to the same dollar", () => {
    const result = rentOrBuy(PAGE);
    const even = {
      ...result,
      chosen: {
        ...result.chosen,
        buy: { ...result.chosen.buy, total: result.chosen.rent.total + 0.2 },
      },
    };
    expect(describeRentOrBuy(even)).toBe(
      "Over 7 years, renting and buying cost about the same.",
    );
  });
});
