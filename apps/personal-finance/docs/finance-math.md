# The money math

How the calculators turn what people type into numbers, with worked examples. Every example here is a test in `tests/finance/`, so a change to the math that breaks one fails `bun test`. When a calculator and an example disagree, fix the math or the example from its source, never the test's tolerance (the plan's stop conditions).

The math is plain TypeScript in `src/finance/`, with no React. It stays unrounded; only what's shown is rounded, to whole dollars.

## Reading what people type (`parse.ts`)

One parser serves every field. It drops dollar signs, percent signs and spaces, and then a comma means one of two things, depending on the field:

- In a dollar field (and a years field), a comma separates thousands, US style: `1,500`, `$1,234,567.50`. A comma anywhere else, as in `150,75`, is a mistake the field names ("…with commas only between thousands, and a period for cents…"), never a number to guess at: read naively, `150,75` would be $15,075.
- In a percent field, a comma is a decimal point. A phone set to a language that writes 6,5 shows only a comma on its decimal keypad, so the field never has to guess.

Each row is a case in `tests/finance/parse.test.ts`:

| Field   | Typed                | Reads as                                               |
| ------- | -------------------- | ------------------------------------------------------ |
| Dollars | `$350,000`           | 350000                                                 |
| Dollars | `1,234`              | 1234                                                   |
| Dollars | `150,75`             | a misplaced comma, with its message                    |
| Percent | `6,5`                | 6.5                                                    |
| Percent | `6.5%`               | 6.5                                                    |
| Any     | (empty)              | missing, never 0                                       |
| Any     | `abc`, `1e3`, `0x10` | invalid: only plain digits and one decimal point count |

The ranges: an amount from $0 to $100,000,000, a rate from 0% to 25%, and from 0 to 80 years, in whole years. Outside them, the field's message names the range, such as "Enter a yearly return from 0% to 25%".

## Growth over time (`growth.ts`)

### The rule

Growth is added once a year (yearly compounding), with the intro talk's rule for deposits:

- A **yearly** deposit goes in at the start of each year, so it earns that year's whole return.
- A **monthly** deposit goes in at the end of each month and earns simple interest until the year ends: the deposit made at the end of month _m_ earns `rate × (12 − m) / 12`. Then the year's balance compounds.

So a year with monthly deposits ends at `balance × (1 + rate) + deposit × (12 + 5.5 × rate)`, since the twelve deposits' months of interest add up to 66 / 12 = 5.5.

The year-by-year loop never divides by the rate, so a 0% return needs no branch of its own: each year just adds the deposits.

A yearly rate, such as an account's APY or a long-run average, already counts the compounding within the year, so this rule takes it as it is. Compounding a true yearly 11% month by month would give $1,465,457 for $200 a month over 40 years, $1,326 below this rule's $1,466,784. Calculators that split a yearly rate into twelve monthly rates show more, because that works out to a higher yearly rate (11% becomes about 11.57%): $1,720,025 for the same deposits, 17% more. The page says so beside the result (R17). _Corrected 2026-11-29: this said real accounts compound monthly and so give more._

### Worked examples

**Example 1: $1,000 a year for 30 years at 8%, from nothing.** The intro talk's first slide.

- Each deposit goes in at the start of the year, so this is an annuity due: `1,000 × ((1.08^30 − 1) / 0.08) × 1.08`.
- 1.08^30 = 10.0627, so `1,000 × 113.2832 × 1.08` = **$122,345.87**, to the cent.

**Example 2: $1,000 a year for 10 years at 8%, then no deposits until year 40.** The talk's second slide.

- After 10 years: `1,000 × ((1.08^10 − 1) / 0.08) × 1.08` = $15,645.49.
- Then 30 years with no deposits: `15,645.49 × 1.08^30` = **$157,435.17**, to the cent. Ten years of deposits beat Example 1's thirty.

**Example 3: $200 a month for 40 years at 11%.** The talk's third slide.

- Each year adds `200 × (12 + 5.5 × 0.11)` = $2,521 at its end, so this is an ordinary annuity of $2,521: `2,521 × ((1.11^40 − 1) / 0.11)`.
- 1.11^40 = 65.0009, so `2,521 × 581.8264` = **$1,466,783.51**. The slide shows $1,466,758, $25.51 less (the plan's H5 records it).

**Example 4: $100 a month for 10 years at 0%.** No return: 120 deposits of $100 come to exactly **$12,000**, with no NaN.

**Example 5: 0 years.** Nothing has time to grow, so the total is the starting amount: $5,000 in, $5,000 out.

**Example 6: the page's example.** $200 a month for 30 years at 7%, from $0 (the example values in `assumptions.ts`, each a starting guess). It comes to **$233,979.37**, from $72,000 put in. In today's dollars, at 3% inflation, that's $96,396 from $47,684 put in.

### Today's dollars

Inflation means a dollar buys less each year. "Today's dollars" shows a future amount as what it would buy now:

- Each year's total is divided by `(1 + inflation)^year`.
- What you put in counts each deposit at what it was worth when it went in: a deposit made at time _t_ (in years) is divided by `(1 + inflation)^t`. A yearly deposit at the start of year _y_ goes in at _t_ = _y_ − 1. A monthly deposit at the end of month _m_ of year _y_ goes in at _t_ = (_y_ − 1) + _m_ / 12. The starting amount goes in at _t_ = 0.
- Deposits stay flat: the same number of dollars every time.

**Example 7: $1,000 a year for 30 years, at the start of each year, with 3% inflation.** What you put in, in today's dollars: `1,000 × (1 − 1.03^−30) / (1 − 1 / 1.03)` = **$20,188.45**, against $30,000 in dollars as they'll be.

**Example 8: $100 a month for 10 years at 0%, with 3% inflation.** The total is `12,000 / 1.03^10` = **$8,929.13** in today's dollars, below the $10,376.24 put in. That's what inflation does to money that doesn't grow, and the sentence says so: "…less than what you put in, $10,376 in today's dollars, because inflation makes each dollar buy less."

## A mortgage (`mortgage.ts`)

### The rule

The standard monthly schedule (KTD9), worked in cents as a lender's schedule is:

- The monthly principal and interest is `L × i × (1 + i)^n / ((1 + i)^n − 1)`, rounded to the cent, with `L` the loan, `i` the yearly rate over 12 and `n` the months. At 0% it's `L / n`.
- Each month's interest is the balance times `i`, rounded to the cent. The rest of the payment pays down the loan, and the last payment pays off whatever is left.
- PMI applies when the down payment, in whole cents, is under 20% of the price rounded to the cent. It costs its yearly rate times the original loan, over 12, a month. It's charged through the month whose payment first brings the balance to 78% of the price or below, and never past the loan's midpoint (month 180 of 360, month 90 of 180), per the [CFPB](https://www.consumerfinance.gov/ask-cfpb/how-and-when-can-i-cancel-my-private-mortgage-insurance-pmi-en-202/). That's the original schedule, which the CFPB's automatic end follows, so paying extra doesn't move it here. The borrower can ask to drop PMI once the schedule reaches 80% of the price: `pmiAskAfter` is the payment that first brings the balance to 80% or below, shown only when it comes before PMI's last month. These rules are for conventional loans; FHA loans have their own insurance.
- Tax and insurance are a year's amount over 12. HOA is monthly. With no loan (the whole price paid up front), the monthly cost is tax, insurance and HOA alone.
- Every two weeks means half the monthly principal and interest, 26 times a year, each payment's interest at the yearly rate over 26. That pays the same as one extra monthly payment a year, and it assumes the lender applies each half payment the day it arrives; one extra payment a year instead pays off in 286 months and saves about $110,400 on Example 13, nearly as much. PMI, tax, insurance and HOA aren't part of that comparison.

### Worked examples

**Example 9: $300,000 at 6.5% over 30 years.** `i` = 0.065 / 12, so the payment is **$1,896.20** a month.

**Example 10: $360,000 at 0% over 30 years.** `360,000 / 360` = exactly **$1,000** a month.

**Example 11: when PMI ends, on a $300,000 home with PMI at 0.7%.**

- 5% down at 6.5% over 30 years: the balance first reaches $234,000 (78%) with payment 135, so PMI is charged for **135 months**, 11 years and 3 months.
- 0% down at 10% over 30 years: the balance wouldn't reach 78% until payment 198, so PMI stops at the midpoint, after **180 months**.
- 10% down at 7% over 15 years: 78% comes with payment **38**, well before the midpoint at 90.

**Example 12: where 20% falls.** On a $163,840.01 price, 20% is $32,768.002, which rounds to $32,768.00. So 20% typed as a percent needs no PMI, $32,768.00 typed in dollars needs none, and $32,767.99 does.

**Example 13: the page's example.** A $350,000 home, 10% down ($35,000), at 7.21% over 30 years from January 2027, with tax at 0.9% of the price ($3,150 a year), insurance at $2,470 a year, PMI at 0.7% and closing costs at 3%.

- The loan is $315,000, and its principal and interest is **$2,140.32** a month.
- PMI is `315,000 × 0.007 / 12` = $183.75 a month, for 118 months (9 years and 10 months): $21,682.50 in all. The balance first reaches $280,000 (80%) with payment 103, in July 2035, so asking then would save 15 months, $2,756.25.
- Tax is $262.50 and insurance $205.83 a month, so the first months cost **$2,792.40**, shown as $2,792. The parts are rounded by `allocateRounded`, so they add up to it.
- The last payment is in December 2056, and the 360 months' interest comes to **$455,509.89**.
- Over the 30 years: $315,000 + $455,509.89 interest + $21,682.50 PMI + $94,500 tax + $74,100 insurance = **$960,792.39**.
- At closing: $35,000 down plus $10,500 in closing costs, **$45,500**. Everything you'd pay, with the cash at closing, is **$1,006,292.39**.
- Every two weeks: $1,070.16 a payment, paid off after 612 payments (23 years and 7 months) with **$115,799.38** less interest, 77 months sooner.

**Example 14: the whole price up front.** A $300,000 home with $300,000 down: no loan, no principal, interest or PMI, and no payoff month. With tax at $2,700 a year, insurance at $2,470 and $100 a month HOA, the monthly cost is $530.83, shown as $531.

## Rent or buy (`rent-or-buy.ts`)

### The rule

The page is our own version of [NerdWallet's Rent vs. Buy Calculator](https://www.nerdwallet.com/mortgages/calculators/rent-vs-buy-calculator), which Hector says works much like The New York Times' calculator. NerdWallet's rules were read off its page on 2026-11-29 and matched to the dollar: every row of its breakdown, for every stay from 1 to 30 years, with its example values (Example 15). For each stay of _N_ years, each path's cost is:

- **Up front.** Renting: a security deposit (months of rent) and any broker fee (a percent of a year's rent). Buying: the down payment and closing costs.
- **Along the way,** month by month. Renting: rent, up by the rent increase each year from year two, and renter's insurance, up with inflation. Buying: principal and interest, PMI, property tax (a percent of the price, held flat), and home insurance, HOA, extra utilities and upkeep (a percent of the price), those four up with inflation from year two.
- **What that money could have earned.** The up-front money and each month's cost (less a twelfth of that year's tax savings) grow at the rate of return, monthly, from the month they're paid to the end of the stay: `upfront × ((1 + r/12)^(12N) − 1) + Σ cost_m × ((1 + r/12)^(12N − m) − 1)`, with month _m_ running from 1. The gain is taxed at the capital gains rate, so the sum is multiplied by `1 − gains rate`.
- **Tax savings,** buying only, each year: the tax bracket times what listing the mortgage interest and property tax with your other deductions takes off, over the standard deduction: `bracket × (max(0, interest + tax + other − standard) − max(0, other − standard))`. The standard deduction is $16,100, or $32,200 filing jointly, for 2026 ([IRS](https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill)), and it and the other deductions rise with inflation from year two.
- **Money back at the end.** Renting: the deposit. Buying: the home's value, `price × (1 + home growth)^N`, less selling costs (a percent of that value), less what's still owed, less capital gains tax on `value − selling costs − price` above the exclusion, $250,000, or $500,000 filing jointly ([IRS Topic 701](https://www.irs.gov/taxtopics/tc701)). The exclusion needs 2 years of owning the home and living in it, so a stay of 1 year gets none, and its gain, held a year or less, is short-term: taxed at the tax bracket, not the capital gains rate ([IRS Topic 409](https://www.irs.gov/taxtopics/tc409)).
- **The total** is up front + along the way + what it could have earned − tax savings − money back, in today's dollars: divided by `(1 + inflation)^(N − 1)`, as NerdWallet does. The page shows each part as it's paid, rounded together so they add up to a total before inflation is taken out (what could have been earned and the money back are as of the stay's end), and then the total in today's dollars on a row of its own. That divisor makes renting and buying compare fairly for one stay, not one stay against another.
- **Which stays buying costs less for:** every run of stays whose buying total, in whole dollars, is below renting's. The totals can cross back, past the tax-free part of the home's gain or with a high return, so the page names each run: "11 years or longer", "only 7 to 20 years". NerdWallet names the first stay where buying is lower. The headline's gap is the difference between the two totals as shown, in whole dollars, and its "a month" is that gap over the stay's months.

Where this departs from NerdWallet's rules (the plan's KTD10, rule 6):

1. The loan is `mortgage.ts`'s, so the same home costs the same on `/mortgage`: PMI ends when the balance reaches 78% of the price or at the loan's midpoint, checked monthly. NerdWallet charges a whole year's PMI while the balance at that year's end is over 80% of the price.
2. Closing costs are a percent of the price, as on `/mortgage`. NerdWallet's are a percent of the loan.
3. Tax savings count only what passes the standard deduction. NerdWallet credits every dollar of interest and property tax, as if every buyer already itemized. With other deductions at the standard deduction or more, the rule above gives NerdWallet's.
4. Capital gains tax is on the gain. NerdWallet taxes the cash back after the loan is paid off, above the exclusion: `0.15 × (value − selling costs − balance − 250,000)`, which counts the down payment and the principal paid as gain. It also applies the exclusion and the capital gains rate at every stay; here a stay of 1 year gets no exclusion and is taxed at the bracket (_added 2026-11-29_).

### Worked examples

**Example 15: NerdWallet's own example.** Rent $2,300 a month, a one-month deposit, renter's insurance $15 a month, no broker fee, rent up 3% a year. A $400,000 home with 10% down at 7.36% over 30 years, closing costs of $10,800 (NerdWallet's 3% of the loan, given here as 2.7% of the price), property tax 1%, insurance $2,000 a year, no HOA, $100 a month in utilities, upkeep 3%, selling costs 4%, home growth 4.5%, PMI 0.6%. Single, 22% bracket, 15% capital gains, a 6% return, 3% inflation. NerdWallet's page showed, on 2026-11-29:

| Stay     | Renting: along the way | Renting: could have earned | Renting: total | Buying: along the way | Buying: money back | Buying: total |
| -------- | ---------------------- | -------------------------- | -------------- | --------------------- | ------------------ | ------------- |
| 1 year   | $27,780                | $781                       | $28,561        | $51,153               | $44,691            | $54,299       |
| 4 years  | $116,221               | $12,833                    | $118,103       | $207,403              | $113,208           | $136,992      |
| 10 years | $318,467               | $95,245                    | $317,075       | $529,461              | $279,622           | $317,973      |
| 30 years | $1,321,645             | $1,641,350                 | $1,257,336     | $1,754,217            | $1,259,972         | $1,204,688    |

- Renting matches at every stay: none of the departures touch it.
- With other deductions of $16,100 (the standard deduction), buying matches every row at 4 years, where PMI applies under both rules and the gain is under the exclusion, and every row at 1 year but the money back and the total: a sale within a year owes 22% on its $1,280 gain here, $281.60, so it's $44,409 back and $54,580 in all. The headline matches too: "Renting costs $18,889 less over 4 years, about $394 a month. Buying costs less if you stay 11 years or longer."
- With other deductions at $0, this page's rule, buying's tax savings over 4 years are $11,558 instead of $26,376, and buying costs less at no stay up to 30 years.
- At 10 years, buying's along-the-way cost is $533,781 here against NerdWallet's $529,461: 24 more months of PMI at $180, from the 78% rule. At 30 years, its money back is $1,319,972 here against $1,259,972: $60,000 less capital gains tax.

**Example 16: the page's example.** The mortgage page's home (Example 13: $350,000, 10% down, 7.21% over 30 years, tax 0.9%, insurance $2,470, PMI 0.7%, no HOA, closing costs 3%) against $2,000 a month in rent, with upkeep at 1% of the price a year (the low end of NerdWallet's rule of thumb), NerdWallet's other defaults, other deductions at $0, and a 7-year stay. Worked independently of the site's code, to the cent:

- **1 year.** Renting: $2,000 up front, $24,180 along the way, $679.59 it could have earned, $2,000 back: **$24,859.59**. Buying: $45,500 up front ($35,000 down and $10,500 closing), $38,208.84 along the way (the first month is $3,184.07), $3,243.05 it could have earned, $2,125.48 tax savings (22% of $22,611.28 interest plus $3,150 tax, less $16,100), $38,946.16 back ($365,750 value, less $14,630 selling costs, $311,927.44 still owed, and $246.40 of tax on the $1,120 gain, at the 22% bracket since it's sold within a year): **$45,880.25**.
- **7 years.** Renting **$186,277.04**, buying **$175,512.85**, in today's dollars: buying costs $10,764 less, about $128 a month.
- **30 years.** Renting **$1,094,394.77**. Buying **$871,379.90**, with $98,764.03 of capital gains tax on the sale: the home is worth $1,310,861.35, so the gain over its price after selling costs is $908,426.90, and $658,426.90 of it is above the exclusion.
- Buying costs less for every stay from 6 years on. With other deductions at $16,100 it does from 4 years, and with NerdWallet's 3% upkeep at no stay up to 30 years.

## Showing numbers (`format.ts`)

Money shows in whole dollars. A shown amount is never NaN, infinity or −$0.

A result's parts are rounded together so they add up to the rounded total, by the largest remainder: round the total, round every part down, then give the dollars left over to the parts with the largest remainders (`allocateRounded`).

Growth over time has two parts, and its year-by-year table shows put-in and total on their own. So `roundedGrowth` rounds put-in and the total each to the nearest dollar, as the table does, and shows what it earned as the difference. The parts still add up, and they match the table's last row. A largest-remainder split could show a put-in a dollar off the table's: in today's dollars, $500 a month for 4 years at 7% and 3% inflation puts in $22,607.61, which the split would show as $22,607 beside the table's $22,608.

**Example 9: parts of $1,210.45, $300.40 and $99.30.** The total, $1,610.15, rounds to $1,610. Rounded down, the parts are $1,210, $300 and $99, which is $1,609. The one dollar left goes to the largest remainder, 0.45, so the parts show as **$1,211, $300 and $99**, which add up to $1,610. Rounding each part on its own would show $1,210 + $300 + $99 = $1,609 beside a total of $1,610.
