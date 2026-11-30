import { formatDollars, formatPercent } from "./format";

// A mortgage's true monthly cost and its schedule (R12, KTD9), worked in cents as a lender's
// schedule is: each month's interest is rounded to the cent, and the last payment pays off
// what's left. docs/finance-math.md has the worked examples tests/finance/mortgage.test.ts
// asserts.

export type MonthYear = { month: number; year: number };

export type MortgageInput = {
  price: number;
  // In dollars. A down payment typed as a percent is turned into dollars before it comes here,
  // with downFromPercent, so both kinds round the same way (KTD9).
  down: number;
  // A yearly rate as a fraction: 0.0721 for 7.21%.
  rate: number;
  years: number;
  // The month of the first payment.
  start: MonthYear;
  taxYearly: number;
  insuranceYearly: number;
  hoaMonthly: number;
  // PMI's yearly rate as a fraction of the original loan.
  pmiRate: number;
  // Closing costs as a fraction of the price.
  closingRate: number;
};

export type MonthRow = {
  index: number;
  date: MonthYear;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
  pmi: number;
};

export type YearRow = {
  year: number;
  payment: number;
  principal: number;
  interest: number;
  pmi: number;
  // What's still owed at the year's end, and what has gone to interest by then.
  balance: number;
  interestSoFar: number;
};

export type Mortgage = {
  loan: number;
  // Principal and interest, the same every month but the last.
  payment: number;
  // A month's PMI while it's charged, and how many months it's charged (0 when there's none).
  pmi: number;
  pmiMonths: number;
  // The payment that first brings the scheduled balance to 80% of the price, after which you
  // can ask the lender to drop PMI; null when PMI ends on its own first, or there's none.
  pmiAskAfter: number | null;
  tax: number;
  insurance: number;
  hoa: number;
  // The first month's whole cost: principal, interest, PMI, tax, insurance and HOA.
  monthly: number;
  months: MonthRow[];
  years: YearRow[];
  // The month of the last payment, or null with no loan.
  payoff: MonthYear | null;
  totals: {
    interest: number;
    pmi: number;
    tax: number;
    insurance: number;
    hoa: number;
    // Everything paid over the term: the loan, its interest, PMI, tax, insurance and HOA.
    all: number;
  };
  closing: { down: number; costs: number; cash: number };
};

export const MORTGAGE_PURPOSE = "to see your payment";

const cents = (value: number) => Math.round(value * 100);
const toCents = (value: number) => Math.round(value * 100) / 100;

// A percent of the price as dollars, rounded to the cent the way the PMI test reads it.
export function downFromPercent(price: number, percent: number): number {
  return Math.round((cents(price) * percent) / 100) / 100;
}

// PMI applies while the down payment, in whole cents, is under 20% of the price rounded to the
// nearest cent (KTD9). Comparing fractions fails: in floating point, 20% of $163,840.01 over the
// price comes out under 0.2.
export function needsPmi(price: number, down: number): boolean {
  return cents(down) < Math.round((cents(price) * 20) / 100);
}

// The monthly principal and interest: L·i·(1+i)^n / ((1+i)^n − 1), or L/n at 0%.
export function monthlyPayment(
  loan: number,
  rate: number,
  months: number,
): number {
  if (loan <= 0) return 0;
  const i = rate / 12;
  if (i === 0) return toCents(loan / months);
  const growth = (1 + i) ** months;
  return toCents((loan * i * growth) / (growth - 1));
}

function addMonths(start: MonthYear, count: number): MonthYear {
  const zeroBased = start.month - 1 + count;
  return {
    month: (zeroBased % 12) + 1,
    year: start.year + Math.floor(zeroBased / 12),
  };
}

export function mortgage(input: MortgageInput): Mortgage {
  const loan = Math.max(0, toCents(input.price - input.down));
  const termMonths = input.years * 12;
  const payment = monthlyPayment(loan, input.rate, termMonths);
  const i = input.rate / 12;
  const hasPmi = loan > 0 && needsPmi(input.price, input.down);
  const pmi = hasPmi ? toCents((loan * input.pmiRate) / 12) : 0;
  const pmiFloor = toCents(input.price * 0.78);
  const pmiAskFloor = toCents(input.price * 0.8);

  // The schedule. PMI is charged through the month the balance first reaches 78% of the price,
  // and never past the loan's midpoint (KTD9). From 80% the borrower can ask to drop it.
  const months: MonthRow[] = [];
  let balance = loan;
  let pmiMonths = 0;
  let pmiAskAfter: number | null = null;
  let pmiEnded = !hasPmi;
  for (let index = 1; index <= termMonths && balance > 0; index++) {
    const interest = toCents(balance * i);
    const scheduled = toCents(payment - interest);
    const principal =
      index === termMonths || scheduled > balance ? balance : scheduled;
    balance = toCents(balance - principal);
    const charged = !pmiEnded && index <= termMonths / 2 ? pmi : 0;
    if (charged > 0) pmiMonths = index;
    if (charged > 0 && pmiAskAfter === null && balance <= pmiAskFloor) {
      pmiAskAfter = index;
    }
    if (balance <= pmiFloor || index >= termMonths / 2) pmiEnded = true;
    months.push({
      index,
      date: addMonths(input.start, index - 1),
      payment: toCents(interest + principal),
      principal,
      interest,
      balance,
      pmi: charged,
    });
  }

  const years: YearRow[] = [];
  let interestSoFar = 0;
  for (const row of months) {
    interestSoFar = toCents(interestSoFar + row.interest);
    const last = years.at(-1);
    if (last && last.year === row.date.year) {
      last.payment = toCents(last.payment + row.payment);
      last.principal = toCents(last.principal + row.principal);
      last.interest = toCents(last.interest + row.interest);
      last.pmi = toCents(last.pmi + row.pmi);
      last.balance = row.balance;
      last.interestSoFar = interestSoFar;
    } else {
      years.push({
        year: row.date.year,
        payment: row.payment,
        principal: row.principal,
        interest: row.interest,
        pmi: row.pmi,
        balance: row.balance,
        interestSoFar,
      });
    }
  }

  const tax = input.taxYearly / 12;
  const insurance = input.insuranceYearly / 12;
  const hoa = input.hoaMonthly;
  const sum = (pick: (row: MonthRow) => number) =>
    toCents(months.reduce((total, row) => total + pick(row), 0));
  const totals = {
    interest: sum((row) => row.interest),
    pmi: sum((row) => row.pmi),
    tax: toCents(input.taxYearly * input.years),
    insurance: toCents(input.insuranceYearly * input.years),
    hoa: toCents(hoa * termMonths),
  };
  const costs = toCents(input.price * input.closingRate);

  return {
    loan,
    payment,
    pmi,
    pmiMonths,
    // Asking only helps when it comes before PMI's last month.
    pmiAskAfter:
      pmiAskAfter !== null && pmiAskAfter < pmiMonths ? pmiAskAfter : null,
    tax,
    insurance,
    hoa,
    monthly: payment + pmi + tax + insurance + hoa,
    months,
    years,
    payoff: months.at(-1)?.date ?? null,
    totals: {
      ...totals,
      all: toCents(
        loan +
          totals.interest +
          totals.pmi +
          totals.tax +
          totals.insurance +
          totals.hoa,
      ),
    },
    closing: { down: input.down, costs, cash: toCents(input.down + costs) },
  };
}

export type Biweekly = {
  // Half the monthly payment, every two weeks: 26 a year, the same as 13 monthly payments.
  payment: number;
  payments: number;
  // How many months it takes, rounded up, and what it saves against paying monthly.
  months: number;
  interest: number;
  interestSaved: number;
  monthsSaved: number;
};

// Paying half the monthly principal and interest every two weeks, with each payment's interest
// at the yearly rate over 26. PMI, tax, insurance and HOA aren't part of the comparison.
export function biweekly(input: MortgageInput, monthly: Mortgage): Biweekly {
  const payment = toCents(monthly.payment / 2);
  const i = input.rate / 26;
  let balance = monthly.loan;
  let interest = 0;
  let payments = 0;
  while (balance > 0 && payments < input.years * 26) {
    const owed = toCents(balance * i);
    const principal = Math.min(toCents(payment - owed), balance);
    interest = toCents(interest + owed);
    balance = toCents(balance - principal);
    payments++;
  }
  const months = Math.ceil((payments * 12) / 26);
  return {
    payment,
    payments,
    months,
    interest,
    interestSaved: toCents(monthly.totals.interest - interest),
    monthsSaved: Math.max(0, monthly.months.length - months),
  };
}

// "9 years and 10 months", "15 years", "1 month".
export function formatSpan(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const part = (count: number, unit: string) =>
    `${count} ${unit}${count === 1 ? "" : "s"}`;
  if (years === 0) return part(rest, "month");
  if (rest === 0) return part(years, "year");
  return `${part(years, "year")} and ${part(rest, "month")}`;
}

// The headline sentence (R14): the home, the down payment and the rate, then the whole monthly
// cost. With no loan, it says the monthly cost is tax, insurance and HOA.
export function describeMortgage(
  input: MortgageInput,
  result: Mortgage,
): string {
  const monthly = formatDollars(result.monthly);
  if (result.loan === 0) {
    return `With the whole ${formatDollars(input.price)} paid up front there's no loan, so you'd pay about ${monthly} a month in tax, insurance and HOA.`;
  }
  const downShare = formatPercent(
    Math.round((input.down / input.price) * 1000) / 10,
  );
  return `For a ${formatDollars(input.price)} home with ${downShare} down at ${formatPercent(input.rate * 100)}, you'd pay about ${monthly} a month.`;
}
