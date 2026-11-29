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
    note: "of the price a year, near the national average of 0.89% in 2024",
    source: {
      name: "NAHB",
      url: "https://eyeonhousing.org/2025/11/property-taxes-by-state-2024/",
    },
    checked: CHECKED,
  },
  insurance: {
    value: 2_470,
    judgment: true,
    note: "a year, near the national average Bankrate reported for August 2025",
    source: null,
    checked: CHECKED,
  },
  pmi: {
    value: 0.7,
    judgment: true,
    note: "of the loan a year, inside the usual range of about 0.5% to 1.5%",
    source: null,
    checked: CHECKED,
  },
  hoa: guess(0),
  closing: {
    value: 3,
    judgment: true,
    note: "of the price, inside the usual range of 2% to 5%",
    source: null,
    checked: CHECKED,
  },
} as const satisfies Record<string, Example | { month: number; year: number }>;
