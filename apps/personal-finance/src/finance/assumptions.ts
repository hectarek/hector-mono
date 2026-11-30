// Every calculator's example values, each with where it comes from and the day it was
// checked (KTD15, R15). The dates are constants, so a prerender reads no clock. A value marked
// `judgment` has no primary source: it's a starting guess to change.
export type Example = {
  value: number;
  judgment: boolean;
  // What the value is measured against, in plain words, or null.
  note: string | null;
  source: { name: string; url: string } | null;
  checked: string;
};

const CHECKED = "2026-11-28";

const guess = (value: number): Example => ({
  value,
  judgment: true,
  note: null,
  source: null,
  checked: CHECKED,
});

// Growth over time: $200 a month for 30 years from $0 at 7%, and 3% inflation for today's
// dollars. The deposit, years and starting amount aren't in the plan's table: they're judgment.
export const GROWTH_EXAMPLE = {
  start: guess(0),
  deposit: guess(200),
  frequency: "monthly",
  years: guess(30),
  rate: {
    value: 7,
    judgment: true,
    note: "below the S&P 500's average of 10.02% a year from 1928 to 2025",
    source: {
      name: "Damodaran, NYU Stern",
      url: "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html",
    },
    checked: CHECKED,
  },
  inflation: guess(3),
} as const satisfies Record<string, Example | "monthly">;

// The yearly returns offered as quick picks, before inflation (R11).
export const QUICK_RETURNS = [4, 7, 10] as const;

// The mortgage calculator's example (U6): a $350,000 home with 10% down over 30 years at this
// week's average rate. The price, down payment, term and start month are starting guesses.
// Freddie Mac's average is for buyers with about 20% down and good credit (the page says so).
export const MORTGAGE_EXAMPLE = {
  price: guess(350_000),
  downPercent: guess(10),
  rate: {
    value: 7.21,
    judgment: false,
    note: "the average 30-year fixed rate for the week of November 25, 2026",
    source: {
      name: "Freddie Mac",
      url: "https://www.freddiemac.com/pmms",
    },
    checked: "2026-11-29",
  },
  years: guess(30),
  start: { month: 1, year: 2027 },
  taxPercent: {
    value: 0.9,
    judgment: false,
    note: "near the national average of 0.89% of the price a year in 2024",
    source: {
      name: "NAHB",
      url: "https://eyeonhousing.org/2025/11/property-taxes-by-state-2024/",
    },
    checked: CHECKED,
  },
  insurance: {
    value: 2_470,
    judgment: false,
    note: "the national average for a policy with $300,000 of coverage, reported in August 2025",
    source: {
      name: "Bankrate",
      url: "https://www.bankrate.com/press-releases/national-average-cost-of-home-insurance-in-the-united-states-is-2470/",
    },
    checked: "2026-11-29",
  },
  pmi: {
    value: 0.7,
    judgment: true,
    note: "inside the range of $30 to $70 a month for each $100,000 borrowed, about 0.36% to 0.84% of the loan a year",
    source: {
      name: "Freddie Mac",
      url: "https://myhome.freddiemac.com/buying/breaking-down-pmi",
    },
    checked: "2026-11-29",
  },
  hoa: guess(0),
  closing: {
    value: 3,
    judgment: true,
    note: "inside the usual range of 2% to 5% of the price",
    source: {
      name: "Freddie Mac",
      url: "https://myhome.freddiemac.com/blog/homebuying/what-are-closing-costs-and-how-much-will-i-pay",
    },
    checked: "2026-11-29",
  },
} as const satisfies Record<string, Example | { month: number; year: number }>;

const NERDWALLET = {
  name: "NerdWallet",
  url: "https://www.nerdwallet.com/mortgages/calculators/rent-vs-buy-calculator",
};

// NerdWallet's Rent vs. Buy Calculator's own example values, as its page set them on 2026-11-29
// (U7, KTD15 as changed).
const nerdwallet = (value: number, note: string | null = null): Example => ({
  value,
  judgment: false,
  note,
  source: NERDWALLET,
  checked: "2026-11-29",
});

// The rent-or-buy calculator's example (U7): the mortgage page's home and loan, so one house is
// one price across the site, against $2,000 a month in rent, with the rest NerdWallet's but
// upkeep, which takes the low end of NerdWallet's own rule of thumb (2026-11-29): its 3% default
// made renting cheaper at every stay.
export const RENT_OR_BUY_EXAMPLE = {
  rent: {
    value: 2_000,
    judgment: true,
    note: "scaled from NerdWallet's example of $2,300 for a $400,000 home",
    source: null,
    checked: "2026-11-29",
  },
  stay: guess(7),
  depositMonths: nerdwallet(1),
  rentersInsurance: nerdwallet(15),
  broker: nerdwallet(0),
  rentGrowth: nerdwallet(3),
  utilities: nerdwallet(100),
  maintenance: {
    value: 1,
    judgment: true,
    note: "the low end of NerdWallet's rule of thumb of 1% to 4% of the price a year",
    source: NERDWALLET,
    checked: "2026-11-29",
  },
  selling: nerdwallet(4),
  homeGrowth: nerdwallet(4.5),
  bracket: nerdwallet(22),
  otherDeductions: guess(0),
  gains: nerdwallet(15),
  investReturn: nerdwallet(6),
  inflation: nerdwallet(3),
} as const satisfies Record<string, Example>;
