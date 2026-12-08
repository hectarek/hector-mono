import type { TopicSlug } from "./topics";

type WordEntry = {
  word: string;
  definition: string;
  // The topics a word belongs to, for the buttons on /words (U13). At least one each.
  topics: readonly TopicSlug[];
};

// The money words the site uses, one plain definition each (R19). A page marks a word's first
// use with <Word slug="…">, so a slug missing here fails the typecheck. Hector reviews the
// definitions before they ship (H6). "asset" and "liability" follow his talk: an asset puts money
// in your pocket, so a house still being paid for is a liability until it's paid off. Net worth
// counts that house's paid-off part all the same (H11).
export const WORDS = {
  amortization: {
    word: "Amortization",
    definition:
      "How a loan gets paid down over time. Each payment covers the interest first, so early payments go more to interest (on a 30-year mortgage, mostly) and later ones more to the loan itself.",
    topics: ["housing", "credit"],
  },
  asset: {
    word: "Asset",
    definition:
      "Something you own that puts money in your pocket, like savings or stocks. A house or car still being paid for takes money out every month, so it becomes an asset once it's paid off.",
    topics: ["basics"],
  },
  "balance-sheet": {
    word: "Balance sheet",
    definition: "A list of what you own and what you owe, at one moment.",
    topics: ["basics"],
  },
  budget: {
    word: "Budget",
    definition:
      "A plan for where each dollar of your pay will go, made before you spend it.",
    topics: ["basics"],
  },
  "capital-gains-tax": {
    word: "Capital gains tax",
    definition:
      "Tax on the profit when you sell something for more than you paid, like stocks or a home. If you've owned your home and lived in it for at least 2 of the last 5 years, up to $250,000 of profit on it is usually tax-free, or $500,000 for a married couple filing jointly.",
    topics: ["taxes", "investing"],
  },
  "cash-flow": {
    word: "Cash flow",
    definition:
      "Money moving in and out of your pocket: pay coming in, bills going out.",
    topics: ["basics"],
  },
  "closing-costs": {
    word: "Closing costs",
    definition:
      "Fees you pay when you buy a home, on top of the down payment. They're often 2% to 5% of the price.",
    topics: ["housing"],
  },
  "compound-growth": {
    word: "Compound growth",
    definition:
      "Growth on top of growth: your money earns a return, and then that return earns a return too.",
    topics: ["investing", "saving"],
  },
  "down-payment": {
    word: "Down payment",
    definition:
      "The part of a home's price you pay up front. The rest is the loan.",
    topics: ["housing"],
  },
  "emergency-fund": {
    word: "Emergency fund",
    definition:
      "Money set aside for surprises, like a car repair or a lost job, so you don't have to borrow.",
    topics: ["saving"],
  },
  equity: {
    word: "Equity",
    definition:
      "The part of your home you own outright: what it's worth, minus what you still owe on it.",
    topics: ["housing"],
  },
  expenses: {
    word: "Expenses",
    definition: "Everything you spend money on, from rent and bills to fun.",
    topics: ["basics"],
  },
  hoa: {
    word: "HOA",
    definition:
      "A homeowners association, which runs a neighborhood or building and charges owners a fee, usually monthly.",
    topics: ["housing"],
  },
  "homeowners-insurance": {
    word: "Homeowners insurance",
    definition:
      "Insurance that lenders require, which pays to repair or rebuild your home after damage like a fire or a storm's wind. It usually doesn't cover floods, which need a policy of their own.",
    topics: ["housing"],
  },
  income: {
    word: "Income",
    definition: "Money coming in, like your pay.",
    topics: ["basics"],
  },
  "income-statement": {
    word: "Income statement",
    definition:
      "A list of the money that comes in over a month or a year, and the money that goes out.",
    topics: ["basics"],
  },
  "index-fund": {
    word: "Index fund",
    definition:
      "One investment that holds the stocks of a whole list of companies, like the S&P 500, so it rises and falls with them. It's a simple, low-cost way to start investing.",
    topics: ["investing"],
  },
  inflation: {
    word: "Inflation",
    definition:
      "Prices rising over time, so the same dollar buys a little less each year.",
    topics: ["investing", "saving"],
  },
  interest: {
    word: "Interest",
    definition:
      "The price of borrowing money, or what you earn for lending it. It's usually a percent of the amount, per year.",
    topics: ["credit", "saving"],
  },
  liability: {
    word: "Liability",
    definition:
      "Something you owe, like a car loan or credit card debt. It takes money out of your pocket.",
    topics: ["basics", "credit"],
  },
  mortgage: {
    word: "Mortgage",
    definition:
      "A loan to buy a home. The home backs the loan, so the lender can take it if the payments stop.",
    topics: ["housing", "credit"],
  },
  "net-worth": {
    word: "Net worth",
    definition:
      "What everything you own is worth, minus everything you owe. A house still being paid for counts for the part you've paid off: its value minus what's left on the loan.",
    topics: ["basics"],
  },
  "opportunity-cost": {
    word: "Opportunity cost",
    definition:
      "What you give up by choosing one thing over another. Money spent on a home can't also be invested, so what it would have earned is a cost too.",
    topics: ["investing", "housing"],
  },
  "passive-income": {
    word: "Passive income",
    definition:
      "Money that comes in without you working for it, like interest, dividends, or rent from a place you own.",
    topics: ["investing"],
  },
  "pay-yourself-first": {
    word: "Pay yourself first",
    definition:
      "Moving money into savings as soon as you're paid, before you pay bills or spend.",
    topics: ["saving"],
  },
  pmi: {
    word: "PMI",
    definition:
      "Private mortgage insurance: a monthly charge that protects the lender on a conventional loan when your down payment is under 20% of the price (FHA loans have their own, with different rules). You can ask to drop it once you owe 80% of the home's original value, and it ends on its own at 78%, or halfway through the loan if that comes first.",
    topics: ["housing"],
  },
  principal: {
    word: "Principal",
    definition:
      "The amount you borrowed, not counting interest. Each payment pays down some of it.",
    topics: ["housing", "credit"],
  },
  "property-tax": {
    word: "Property tax",
    definition:
      "A yearly tax on a home, set by local governments such as your county, city or school district. It's a percent of the home's assessed value, which can be less than what it would sell for.",
    topics: ["housing", "taxes"],
  },
  "rat-race": {
    word: "Rat race",
    definition:
      "Working to pay for what you spend, then spending to get through the work, over and over.",
    topics: ["basics"],
  },
  return: {
    word: "Return",
    definition:
      "What your money earns in a year, as a percent. A 7% return turns $100 into $107.",
    topics: ["investing"],
  },
  "s-and-p-500": {
    word: "S&P 500",
    definition:
      "A list of 500 large US companies. How their stocks do together is a common measure of the stock market.",
    topics: ["investing"],
  },
  "standard-deduction": {
    word: "Standard deduction",
    definition:
      "A set amount of your income that isn't taxed, if you don't list your deductions one by one. For 2026 it's $16,100, or $32,200 for a married couple filing together.",
    topics: ["taxes"],
  },
  stock: {
    word: "Stock",
    definition:
      "A small share of a company. If the company grows, your share can be worth more.",
    topics: ["investing"],
  },
  "tax-bracket": {
    word: "Tax bracket",
    definition:
      "The tax rate on your last dollars of income. In the 22% bracket, each dollar you can deduct saves 22 cents, and deductions you list one by one count only for the part above the standard deduction.",
    topics: ["taxes"],
  },
  "todays-dollars": {
    word: "Today's dollars",
    definition:
      "Future amounts shrunk by inflation, so you can compare them with what money buys now.",
    topics: ["investing"],
  },
} as const satisfies Record<string, WordEntry>;

export type WordSlug = keyof typeof WORDS;

export function wordsInOrder(): { slug: WordSlug; entry: WordEntry }[] {
  return (Object.keys(WORDS) as WordSlug[])
    .map((slug) => ({ slug, entry: WORDS[slug] }))
    .sort((a, b) => a.entry.word.localeCompare(b.entry.word));
}
