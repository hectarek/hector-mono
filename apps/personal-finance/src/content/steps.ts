// The Start here walkthrough: Hector's intro talk, one step per slide in the deck's order (U14).
// Each step shows what its slide shows, redrawn in the site's look with the slide's layout kept
// (H9), and its words are the speaker notes, trimmed for someone reading alone (D4). A step has
// its picture and at most two blocks of words, so three things on screen (R6). Each step lives
// at /start/<slug>, the first also at /start. A slug is a link people may have been sent, so it
// never changes or gets reused. Hector reviews the words before they ship (H6).
//
// In a text block, [[shown words|glossary-slug]] marks a word's first use on the step, which
// renders as <Word> (R19).

import type { DepositFrequency } from "@/src/finance/growth";
import type { Look } from "./look";
import type { WordSlug } from "./words";

// The talk's four parts, from its second slide. A step's place in them shows beside its number.
export const PARTS = [
  "Why care about wealth?",
  "A few words to know",
  "The situation most people are in, and the way out",
  "How to use money: budget, and save first",
] as const;

type Part = 1 | 2 | 3 | 4;

// The slides redrawn as pictures (app/_components/walkthrough/slides.tsx).
type Drawing =
  | "parts"
  | "why-care"
  | "goals"
  | "own-and-owe"
  | "paid-off"
  | "two-lists"
  | "rat-race"
  | "quote"
  | "formula"
  | "hundred-dollars"
  | "escape"
  | "households"
  | "start-here"
  | "sort-your-pay"
  | "pay-yourself-first";

type Picture =
  // The band is the picture: the title slide and the full-colour statement slides, whose words
  // fill the band in large type.
  | { kind: "statement" }
  | { kind: "drawing"; drawing: Drawing }
  // A growth slide: the talk's chart on an age axis from 25 to 65, plotted from the same math as
  // /compound-growth, with the deposit as its one field (R8), and the slide's reaction and note.
  | {
      kind: "growth";
      deposit: number;
      frequency: DepositFrequency;
      depositYears: number;
      years: number;
      yearlyReturn: number;
      startAge: number;
      reaction: string;
      footnote: string;
    };

type StepBlock =
  | { kind: "text"; text: string }
  // A question to think about, or a detail for the curious, with its answer behind a tap (the
  // talk asks the room; a reader alone gets to guess first). Its text can mark words.
  | { kind: "reveal"; summary: string; text: string }
  | { kind: "link"; slug: string; label: string }
  | { kind: "topics" };

// A step's look is the field and sticker of the idea it teaches. The title and the talk's list
// of parts come before its four parts, so they have none.
type Step = {
  slug: string;
  title: string;
  part: Part | null;
  look: Look;
  picture: Picture;
  blocks: readonly StepBlock[];
};

// The deck's 22 slides in its order. docs/build-plan.md (U14) maps each slide to its step.
export const STEPS: readonly Step[] = [
  {
    slug: "personal-finance",
    title: "Personal Finance",
    part: null,
    look: { field: "deep", sticker: "jar" },
    picture: { kind: "statement" },
    blocks: [
      {
        kind: "text",
        text: "A short talk about money and how to make it work for you, one slide at a time. Read it at your own pace: tap Next, swipe, or use the arrow keys.",
      },
    ],
  },
  {
    slug: "what-you-will-learn",
    title: "What you'll learn",
    part: null,
    look: { field: "mint", sticker: "flag" },
    picture: { kind: "drawing", drawing: "parts" },
    blocks: [
      {
        kind: "text",
        text: "First, why money is worth caring about. Next, a few words to know. Then the situation most people find themselves in, and the way out of it. Last, how to use your money to get there.",
      },
    ],
  },
  {
    slug: "why-money-matters",
    title: "Why care about wealth?",
    part: 1,
    look: { field: "mint", sticker: "banknote" },
    picture: { kind: "drawing", drawing: "why-care" },
    blocks: [
      {
        kind: "text",
        text: "Everyone likes having money. What it really gives you is choices: the freedom to do what you want, a cushion when a hospital bill or a disaster comes, and the chance at things that seem out of reach, like your own business, a dream home or seeing the world.",
      },
      {
        kind: "text",
        text: "Getting good with money is about a bigger life, not a smaller one.",
      },
    ],
  },
  {
    slug: "start-with-goals",
    title: "Money starts with goals",
    part: 1,
    look: { field: "ink", sticker: "flag" },
    picture: { kind: "drawing", drawing: "goals" },
    blocks: [
      {
        kind: "text",
        text: "Before any numbers, decide what you want your money to do. Travel, more school, a child, a car, a home, a comfortable retirement: those are some common goals, and only a start.",
      },
      {
        kind: "text",
        text: "Pick one or two of your own, and keep them in mind as you go.",
      },
    ],
  },
  {
    slug: "what-you-own-and-owe",
    title: "What you own and what you owe",
    part: 2,
    look: { field: "green", sticker: "key" },
    picture: { kind: "drawing", drawing: "own-and-owe" },
    blocks: [
      {
        kind: "text",
        text: "Two words to know. An [[asset|asset]] is something you own that puts money in your pocket, like savings or stocks. A [[liability|liability]] is something you owe, and it takes money out of your pocket.",
      },
      {
        kind: "text",
        text: "Notice the house and the car are on the owe side. Most people are still making payments on them, and if the payments stop, the bank can take them back, even with little left on the loan.",
      },
    ],
  },
  {
    slug: "once-its-paid-off",
    title: "Once it's paid off",
    part: 2,
    look: { field: "kraft", sticker: "house" },
    picture: { kind: "drawing", drawing: "paid-off" },
    blocks: [
      {
        kind: "text",
        text: "Until a house is paid off and truly yours, its payment takes money out of your pocket every month, so it sits on the owe side. Once it's paid off, it moves across. Owning things that are truly yours is what makes people rich.",
      },
      {
        kind: "text",
        text: "Your [[net worth|net-worth]] counts the house a little differently: the part you've paid off is already yours, and it grows with every payment.",
      },
    ],
  },
  {
    slug: "where-money-goes",
    title: "A typical person's situation",
    part: 2,
    look: { field: "sage", sticker: "card" },
    picture: { kind: "drawing", drawing: "two-lists" },
    blocks: [
      {
        kind: "text",
        text: "A [[balance sheet|balance-sheet]] lists what a person owns and what they owe. A car loan or a home loan isn't bad in itself: people need a place to live, and it's normal as long as the payments fit and leave room for your goals.",
      },
      {
        kind: "text",
        text: "An [[income statement|income-statement]] shows the money that moves. [[Income|income]] comes in, mostly pay, and [[expenses|expenses]] go out. When the expenses use up all of the income every month, that's living paycheck to paycheck.",
      },
    ],
  },
  {
    slug: "the-work-and-spend-loop",
    title: "Most people's situation",
    part: 3,
    look: { field: "kraft", sticker: "calculator" },
    picture: { kind: "drawing", drawing: "rat-race" },
    blocks: [
      {
        kind: "text",
        text: "Most adults wake up, go to work, work hard for someone else, then get home tired and spend money to feel better until bed. It starts over five days a week or more, and time off goes to spending more just to recover.",
      },
      {
        kind: "text",
        text: "This is the [[rat race|rat-race]]. Most of us are in it. It doesn't have to be forever.",
      },
    ],
  },
  {
    slug: "think-like-an-investor",
    title: "So how do I break the cycle?",
    part: 3,
    look: { field: "gold", sticker: "key" },
    picture: { kind: "statement" },
    blocks: [
      {
        kind: "text",
        text: "Change how you think: from someone who only spends to an investor. Investors aren't just rich people with stocks. Starting is easier, and can be smaller, than most people think.",
      },
      {
        kind: "text",
        text: "Over time, what you invest can pay you [[passive income|passive-income]]: money you don't have to work for. With enough of it, you could stop working someday, if you want to.",
      },
    ],
  },
  {
    slug: "the-lazy-way-out",
    title: "How to escape? The lazy way!",
    part: 3,
    look: { field: "mint", sticker: "coins" },
    picture: { kind: "drawing", drawing: "quote" },
    blocks: [
      {
        kind: "text",
        text: "This line about compound interest is often credited to Albert Einstein. There's no record he said it: the earliest anyone has found is a 1916 newspaper ad for an investment company.",
      },
      {
        kind: "text",
        text: "Money you save or invest earns a [[return|return]]. Then that return earns a return too. That's [[compound growth|compound-growth]], and it's easier to see than to explain.",
      },
    ],
  },
  {
    slug: "compound-interest-formula",
    title: "Compound interest",
    part: 3,
    look: { field: "green", sticker: "calculator" },
    picture: { kind: "drawing", drawing: "formula" },
    blocks: [
      {
        kind: "text",
        text: "It's a formula, if you're curious. If you're like me, you'd rather see what it does, so the next step skips straight to an example.",
      },
      {
        kind: "reveal",
        summary: "What the letters mean",
        text: "The formula works out what one amount, put in at the start, grows to. P is that amount, r is the yearly rate, n is how many times a year the growth is added, and t is the years. A is what you end up with.",
      },
    ],
  },
  {
    slug: "a-hundred-dollars-for-two-years",
    title: "$100 for two years",
    part: 3,
    look: { field: "kraft", sticker: "coins" },
    picture: { kind: "drawing", drawing: "hundred-dollars" },
    blocks: [
      {
        kind: "text",
        text: "Say you put $100 in the bank at 10% interest and leave it alone. After a year you have $110, since 10% of $100 is $10. How much after two years? Guess, then tap the question mark.",
      },
      {
        kind: "reveal",
        summary: "Why $121, not $120?",
        text: "The second year's 10% is on the whole $110, so it earns $11. Your interest earned interest: that's [[compound growth|compound-growth]]. It isn't a trick. It's just how it works.",
      },
    ],
  },
  {
    slug: "starting-at-35",
    title: "Starting at 35",
    part: 3,
    look: { field: "deep", sticker: "bars" },
    picture: {
      kind: "growth",
      deposit: 1000,
      frequency: "yearly",
      depositYears: 30,
      years: 30,
      yearlyReturn: 0.08,
      startAge: 35,
      reaction: "Not bad",
      footnote:
        "8% a year is less than the S&P 500's long-run average, about 10% a year since 1928, with dividends.",
    },
    blocks: [
      {
        kind: "text",
        text: "Now bigger. You're 35, and you put $1,000 a year into an account that grows about 8% a year, until you're 65. You'd end up with about four times what you put in, for doing nothing but leaving it alone.",
      },
    ],
  },
  {
    slug: "start-early-then-stop",
    title: "Start early, then stop",
    part: 3,
    look: { field: "gold", sticker: "jar" },
    picture: {
      kind: "growth",
      deposit: 1000,
      frequency: "yearly",
      depositYears: 10,
      years: 40,
      yearlyReturn: 0.08,
      startAge: 25,
      reaction: "Wait, what?",
      footnote:
        "8% a year is less than the S&P 500's long-run average, about 10% a year since 1928, with dividends.",
    },
    blocks: [
      {
        kind: "text",
        text: "This time, start at 25. Put in $1,000 a year for just 10 years, then stop adding and leave it alone until 65.",
      },
      {
        kind: "text",
        text: "That's a third of what went in last time, $10,000 against $30,000, and it grows to more: over 15 times what you put in. The difference is time. That's why starting early matters most.",
      },
    ],
  },
  {
    slug: "a-little-every-month",
    title: "A little every month",
    part: 3,
    look: { field: "deep", sticker: "coins" },
    picture: {
      kind: "growth",
      deposit: 200,
      frequency: "monthly",
      depositYears: 40,
      years: 40,
      yearlyReturn: 0.11,
      startAge: 25,
      reaction: "Omg, no way?!",
      footnote:
        "11% a year is more than the S&P 500's long-run average, about 10% a year since 1928, with dividends.",
    },
    blocks: [
      {
        kind: "text",
        text: "Last one. From 25 to 65, put $200 a month into an [[index fund|index-fund]] that follows the [[stock|stock]] market, and say it grows 11% a year. That's more than the [[S&P 500|s-and-p-500]] has averaged over the long run, and it goes up and down along the way.",
      },
      {
        kind: "text",
        text: "Even after [[inflation|inflation]], that's real money for a goal: a dream home, months of travel, or a retirement you never have to work through.",
      },
    ],
  },
  {
    slug: "the-way-out",
    title: "How to escape",
    part: 3,
    look: { field: "green", sticker: "key" },
    picture: { kind: "drawing", drawing: "escape" },
    blocks: [
      {
        kind: "text",
        text: "Build up enough [[passive income|passive-income]] and the loop changes: you wake up, do what serves you, and your money keeps making money, as long as you don't spend it all.",
      },
      {
        kind: "link",
        slug: "compound-growth",
        label: "See what 5, 10 or 20 more years do",
      },
    ],
  },
  {
    slug: "what-puts-money-in-your-pocket",
    title: "What puts money in your pocket",
    part: 3,
    look: { field: "deep", sticker: "bars" },
    picture: { kind: "drawing", drawing: "households" },
    blocks: [
      {
        kind: "text",
        text: "Here's the [[cash flow|cash-flow]] of three kinds of households, redrawn from the book Rich Dad Poor Dad. Living paycheck to paycheck, pay comes in and goes right back out, and debt can grow on itself, compounding the wrong way. That's rarely the person's fault.",
      },
      {
        kind: "text",
        text: "In the middle, much of the pay goes out to loan payments, and little is left to grow. People who build wealth buy [[assets|asset]] first, and what those pay them keeps growing.",
      },
    ],
  },
  {
    slug: "where-to-begin",
    title: "Sounds too easy? Start here",
    part: 4,
    look: { field: "ink", sticker: "flag" },
    picture: { kind: "drawing", drawing: "start-here" },
    blocks: [
      {
        kind: "text",
        text: "It's 30 or 40 years of waiting, so it's hard to put first. Start small, and start now.",
      },
      {
        kind: "text",
        text: "A [[budget|budget]] shows you your own balance sheet and income statement, and the next steps show how to pay yourself first.",
      },
    ],
  },
  {
    slug: "you-are-worthy",
    title: "You are worthy to be wealthy",
    part: 4,
    look: { field: "green", sticker: "jar" },
    picture: { kind: "statement" },
    blocks: [
      {
        kind: "text",
        text: "If you think wealth isn't for people like you, it never starts. Accepting that you, even you, can build it is how you start, and how you work out the way there.",
      },
    ],
  },
  {
    slug: "know-where-it-goes",
    title: "Know where it goes",
    part: 4,
    look: { field: "kraft", sticker: "calculator" },
    picture: { kind: "drawing", drawing: "sort-your-pay" },
    blocks: [
      {
        kind: "text",
        text: "People who build wealth know where their money goes. You can't grow what you don't measure, so start with a [[budget|budget]]: a plan for each dollar of your pay.",
      },
      {
        kind: "text",
        text: "Finding an extra $200 a month can feel impossible, especially in school or with kids. Start small: cancel a streaming service you barely use, and take a list to the grocery store instead of buying on a whim. Little things add up.",
      },
    ],
  },
  {
    slug: "pay-yourself-first",
    title: "Pay yourself first",
    part: 4,
    look: { field: "gold", sticker: "jar" },
    picture: { kind: "drawing", drawing: "pay-yourself-first" },
    blocks: [
      {
        kind: "text",
        text: "Most people pay their bills first and save what's left, which is often nothing. [[Pay yourself first|pay-yourself-first]]: treat saving as the most important bill you owe, and pay it the day you're paid.",
      },
      {
        kind: "text",
        text: 'Skipping it "just this once" is how saving stops. Paying yourself first keeps you on track.',
      },
    ],
  },
  {
    slug: "where-to-next",
    title: "You got this!",
    part: 4,
    look: { field: "mint", sticker: "flag" },
    picture: { kind: "statement" },
    blocks: [
      {
        kind: "text",
        text: "This can feel like a lot, and that's normal. Anyone can do it, and it starts with believing you can. There's no end of money advice in books and online: get curious, find what works for you, and pick a topic to go deeper.",
      },
      { kind: "topics" },
    ],
  },
];

const WORD_MARK = /\[\[([^|\]]+)\|([a-z0-9-]+)\]\]/g;

// The glossary slugs a text block marks.
export function wordMarks(text: string): string[] {
  return [...text.matchAll(WORD_MARK)].map((match) => match[2] ?? "");
}

// A text block split into plain runs and marked words, for rendering.
// Every mark's slug is a glossary word: tests/content/steps.test.ts checks them against WORDS.
export function textParts(
  text: string,
): ({ text: string } | { text: string; word: WordSlug })[] {
  const parts: ({ text: string } | { text: string; word: WordSlug })[] = [];
  let last = 0;
  for (const match of text.matchAll(WORD_MARK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: match[1] ?? "", word: (match[2] ?? "") as WordSlug });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
