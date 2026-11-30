import { formatDollars, formatYears } from "./format";
import { type MortgageInput, mortgage } from "./mortgage";

// Rent or buy (R13, KTD10): what each path costs over the years you'd stay, NerdWallet's way.
// Its Rent vs. Buy Calculator was matched to the dollar on 2026-11-29; this page keeps its rules
// except the four KTD10 lists (rule 6). docs/finance-math.md has the worked examples
// tests/finance/rent-or-buy.test.ts asserts.

export type FilingStatus = "single" | "joint";

// The 2026 standard deduction (IRS, Rev. Proc. 2025-32). Only itemized deductions above it save
// tax, so it rises with inflation, as the IRS raises it each year.
export const STANDARD_DEDUCTION: Record<FilingStatus, number> = {
  single: 16_100,
  joint: 32_200,
};

// The gain on selling your main home that isn't taxed (IRC section 121), once you've owned it
// and lived in it for EXCLUSION_YEARS.
const HOME_SALE_EXCLUSION: Record<FilingStatus, number> = {
  single: 250_000,
  joint: 500_000,
};
const EXCLUSION_YEARS = 2;

export const LONGEST_STAY = 30;

export const RENT_OR_BUY_PURPOSE = "to compare renting and buying";

export type RentOrBuyInput = {
  // Renting. Rent and renter's insurance are a month's; the deposit is in months of rent, and
  // the broker fee a fraction of a year's rent.
  rent: number;
  depositMonths: number;
  rentersInsurance: number;
  brokerRate: number;
  rentGrowth: number;
  // Buying: the loan and its costs, read exactly as /mortgage reads them, so one house is one
  // price across the site.
  home: MortgageInput;
  // Extra utilities a month, and maintenance and selling as fractions of the price and the sale.
  utilities: number;
  maintenanceRate: number;
  sellingRate: number;
  homeGrowth: number;
  // Taxes and investing. Every rate is a yearly fraction.
  filing: FilingStatus;
  taxBracket: number;
  // Deductions you'd list anyway, a year in today's dollars, such as state income tax. At the
  // standard deduction or more, every dollar of mortgage interest and property tax saves tax,
  // which is NerdWallet's assumption; at 0, only what passes the standard deduction does.
  otherDeductions: number;
  gainsRate: number;
  investReturn: number;
  inflation: number;
  // The years you'd stay, from 1 to LONGEST_STAY.
  stay: number;
};

// One path's cost over a stay, in dollars as they're paid. Only `total` is in today's dollars.
export type PathCost = {
  upfront: number;
  alongTheWay: number;
  // What the up-front and monthly money would have earned invested instead (opportunity cost).
  couldHaveEarned: number;
  taxSavings: number;
  back: number;
  total: number;
};

export type Stay = {
  years: number;
  // Dividing by this turns dollars as they'll be into today's dollars: (1 + inflation)^(years − 1).
  todayFactor: number;
  rent: PathCost;
  buy: PathCost;
};

// A run of stays, in years, such as 7 to 20.
export type StayRange = { from: number; to: number };

export type RentOrBuy = {
  // Every stay from 1 to 30 years, for the chart.
  stays: Stay[];
  chosen: Stay;
  // Every run of stays for which buying's total is below renting's, shortest stays first.
  buyingCostsLess: StayRange[];
};

const sum = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0);

export function rentOrBuy(input: RentOrBuyInput): RentOrBuy {
  const loan = mortgage(input.home);
  const months = LONGEST_STAY * 12;
  const raised = (rate: number, year: number) => (1 + rate) ** (year - 1);
  const yearOf = (month: number) => Math.floor(month / 12) + 1;

  // Each month's cost along the way, months 0 to 359.
  const rentMonths: number[] = [];
  const buyMonths: number[] = [];
  const interestByYear = new Array<number>(LONGEST_STAY).fill(0);
  const maintenance = input.maintenanceRate * input.home.price;
  for (let month = 0; month < months; month++) {
    const year = yearOf(month);
    rentMonths.push(
      input.rent * raised(input.rentGrowth, year) +
        input.rentersInsurance * raised(input.inflation, year),
    );
    const row = loan.months[month];
    interestByYear[year - 1] =
      (interestByYear[year - 1] ?? 0) + (row?.interest ?? 0);
    buyMonths.push(
      (row?.payment ?? 0) +
        (row?.pmi ?? 0) +
        input.home.taxYearly / 12 +
        (input.home.insuranceYearly / 12 +
          input.home.hoaMonthly +
          input.utilities +
          maintenance / 12) *
          raised(input.inflation, year),
    );
  }

  // A year's tax savings, at the tax bracket: what listing the mortgage interest and property tax
  // with your other deductions saves over what you'd deduct without them. Only the part of the
  // list above the standard deduction counts (KTD10, rule 6.3).
  const taxSavings = interestByYear.map((interest, index) => {
    const year = index + 1;
    const standard =
      STANDARD_DEDUCTION[input.filing] * raised(input.inflation, year);
    const other = input.otherDeductions * raised(input.inflation, year);
    const listed = interest + input.home.taxYearly + other;
    return (
      input.taxBracket *
      (Math.max(0, listed - standard) - Math.max(0, other - standard))
    );
  });

  const rentUpfront =
    input.depositMonths * input.rent + input.brokerRate * input.rent * 12;
  const buyUpfront = loan.closing.cash;
  const monthlyReturn = input.investReturn / 12;
  const keep = 1 - input.gainsRate;

  // What the money paid would have earned by the end of the stay, invested monthly at the rate of
  // return, after capital gains tax on the gain (KTD10, rule 4).
  const couldHaveEarned = (
    upfront: number,
    flows: readonly number[],
    stayMonths: number,
  ) => {
    const grown = (count: number) => (1 + monthlyReturn) ** count - 1;
    let earned = upfront * grown(stayMonths);
    for (let month = 0; month < stayMonths; month++) {
      earned += (flows[month] ?? 0) * grown(stayMonths - month - 1);
    }
    return keep * earned;
  };
  const buyNet = buyMonths.map(
    (cost, month) => cost - (taxSavings[yearOf(month) - 1] ?? 0) / 12,
  );

  const stays: Stay[] = [];
  for (let years = 1; years <= LONGEST_STAY; years++) {
    const stayMonths = years * 12;
    const todayFactor = raised(input.inflation, years);

    const rentBack = input.depositMonths * input.rent;
    const rentAlong = sum(rentMonths.slice(0, stayMonths));
    const rentEarned = couldHaveEarned(rentUpfront, rentMonths, stayMonths);

    const value = input.home.price * (1 + input.homeGrowth) ** years;
    const selling = input.sellingRate * value;
    const balance =
      stayMonths <= loan.months.length
        ? (loan.months[stayMonths - 1]?.balance ?? 0)
        : 0;
    // Tax on the home's gain, not on the cash back (KTD10, rule 6.4). The gain is tax-free up to
    // the exclusion only after 2 years of owning and living there (IRS Topic 701), and a home sold
    // within a year is a short-term gain, taxed at the bracket (Topic 409).
    const gain = value - selling - input.home.price;
    const exclusion =
      years >= EXCLUSION_YEARS ? HOME_SALE_EXCLUSION[input.filing] : 0;
    const gainsRate = years <= 1 ? input.taxBracket : input.gainsRate;
    const gainsTax = gainsRate * Math.max(0, gain - exclusion);
    const buyBack = value - selling - balance - gainsTax;
    const buyAlong = sum(buyMonths.slice(0, stayMonths));
    const buySavings = sum(taxSavings.slice(0, years));
    const buyEarned = couldHaveEarned(buyUpfront, buyNet, stayMonths);

    const path = (
      upfront: number,
      alongTheWay: number,
      earned: number,
      savings: number,
      back: number,
    ): PathCost => ({
      upfront,
      alongTheWay,
      couldHaveEarned: earned,
      taxSavings: savings,
      back,
      total: (upfront + alongTheWay + earned - savings - back) / todayFactor,
    });
    stays.push({
      years,
      todayFactor,
      rent: path(rentUpfront, rentAlong, rentEarned, 0, rentBack),
      buy: path(buyUpfront, buyAlong, buyEarned, buySavings, buyBack),
    });
  }

  const chosen = stays[Math.min(Math.max(input.stay, 1), LONGEST_STAY) - 1];
  if (!chosen) throw new Error(`No stay of ${input.stay} years`);
  return { stays, chosen, buyingCostsLess: cheaperToBuy(stays) };
}

type Totals = {
  years: number;
  rent: { total: number };
  buy: { total: number };
};

// Every run of stays for which buying's total, in whole dollars as shown, is below renting's
// (KTD10, rule 5). The totals can cross back: past the tax-free part of a home's gain, or with a
// high return, renting can catch up again, so buying may cost less only for a middle range.
export function cheaperToBuy(stays: readonly Totals[]): StayRange[] {
  const runs: StayRange[] = [];
  for (const stay of stays) {
    if (Math.round(stay.buy.total) >= Math.round(stay.rent.total)) continue;
    const last = runs.at(-1);
    if (last && last.to === stay.years - 1) last.to = stay.years;
    else runs.push({ from: stay.years, to: stay.years });
  }
  return runs;
}

// The headline (R14): which path costs less over the stay, by how much, and how much a month.
export function describeRentOrBuy(result: RentOrBuy): string {
  const { chosen } = result;
  // The gap between the totals as they're shown, in whole dollars, so the sentence and the two
  // totals under it agree.
  const gap = Math.round(chosen.rent.total) - Math.round(chosen.buy.total);
  const over = formatYears(chosen.years);
  if (gap === 0) return `Over ${over}, renting and buying cost about the same.`;
  return `${gap > 0 ? "Buying" : "Renting"} costs ${formatDollars(Math.abs(gap))} less over ${over}, about ${formatDollars(Math.abs(gap) / (chosen.years * 12))} a month.`;
}

// "7 to 20 years", "11 years or longer", "5 years or less", "exactly 3 years".
function describeRange({ from, to }: StayRange): string {
  if (to === LONGEST_STAY) return `${formatYears(from)} or longer`;
  if (from === to) return `exactly ${formatYears(from)}`;
  if (from === 1) return `${formatYears(to)} or less`;
  return `${from} to ${to} years`;
}

// Which stays buying costs less for, said under the headline and announced with it.
export function describeBreakEven(result: RentOrBuy): string {
  const runs = result.buyingCostsLess;
  if (runs.length === 0) {
    return `Buying doesn't cost less for any stay up to ${LONGEST_STAY} years.`;
  }
  const [first] = runs;
  if (runs.length === 1 && first?.from === 1 && first.to === LONGEST_STAY) {
    return "Buying costs less however long you stay.";
  }
  const parts = runs.map(describeRange);
  const listed =
    parts.length === 1
      ? (parts[0] ?? "")
      : `${parts.slice(0, -1).join(", ")} or ${parts.at(-1) ?? ""}`;
  const only = runs.at(-1)?.to === LONGEST_STAY ? "" : "only ";
  return `Buying costs less ${only}if you stay ${listed}.`;
}

// The average month of a stay, each path's total over its months: the chart's points and the
// rows of its table, from one place so the two can't disagree.
export function averageMonth(stay: Stay): { rent: number; buy: number } {
  const months = stay.years * 12;
  return { rent: stay.rent.total / months, buy: stay.buy.total / months };
}
