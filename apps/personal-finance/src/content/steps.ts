// The Start here walkthrough: Hector's intro talk, rewritten from his script for someone reading
// alone (D4, U10), one idea per step with at most three blocks on screen (R6). Each step lives at /start/<slug>, the
// first also at /start. A slug is a link people may have been sent, so it never changes or gets
// reused. Hector reviews the words before they ship (H6).
//
// In a text block, [[shown words|glossary-slug]] marks a word's first use on the step, which
// renders as <Word> (R19).

import type { DepositFrequency } from "@/src/finance/growth";
import type { Look } from "./look";
import type { WordSlug } from "./words";

type Diagram =
  | "money-in-and-out"
  | "own-and-owe"
  | "work-and-spend-loop"
  | "money-works-loop"
  | "hundred-dollars"
  | "three-households"
  | "where-pay-goes"
  | "pay-yourself-first";

type StepBlock =
  | { kind: "text"; text: string }
  | { kind: "list"; items: readonly string[] }
  | { kind: "diagram"; diagram: Diagram }
  // A question to think about, or a detail for the curious, with its answer behind a tap (the
  // talk asks the room; a reader alone gets to guess first). Its text can mark words.
  | { kind: "reveal"; summary: string; text: string }
  // A live growth example: the talk's numbers, with the deposit as the one field to change (R8).
  | {
      kind: "growth";
      deposit: number;
      frequency: DepositFrequency;
      depositYears: number;
      years: number;
      yearlyReturn: number;
      startAge: number;
    }
  | { kind: "link"; slug: string; label: string }
  | { kind: "topics" };

// A step's look is the field and sticker of the idea it teaches.
type Step = {
  slug: string;
  title: string;
  look: Look;
  blocks: readonly StepBlock[];
};

// The deck's 22 slides in its order, from Hector's speaker notes (U10): the title and agenda
// need no step, two slides became steps of their own, and the last few fold into their
// neighbours. docs/build-plan.md (U10) maps each slide to its step.
export const STEPS: readonly Step[] = [
  {
    slug: "why-money-matters",
    title: "Why money is worth learning",
    look: { field: "mint", sticker: "banknote" },
    blocks: [
      {
        kind: "text",
        text: "Everyone likes having money. What it really gives you is choices.",
      },
      {
        kind: "list",
        items: [
          "Freedom: more say over how you spend your days.",
          "Security: a cushion for surprises, like a hospital bill or a disaster.",
          "Opportunity: room for what seems out of reach, like your own business, a dream home or seeing the world.",
        ],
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
    look: { field: "ink", sticker: "flag" },
    blocks: [
      {
        kind: "text",
        text: "Before any numbers, decide what you want your money to do. Some common goals:",
      },
      {
        kind: "list",
        items: [
          "Travel.",
          "College, or more school.",
          "Having a child.",
          "Buying a home, or a car.",
          "A comfortable retirement.",
        ],
      },
      {
        kind: "text",
        text: "Those are only a start. Pick one or two of your own, and keep them in mind as you go.",
      },
    ],
  },
  {
    slug: "what-you-own-and-owe",
    title: "What you own and what you owe",
    look: { field: "green", sticker: "key" },
    blocks: [
      {
        kind: "text",
        text: "Two words to know. An [[asset|asset]] is something you own that's worth money and is truly yours, like savings or stocks. A [[liability|liability]] is something you owe.",
      },
      { kind: "diagram", diagram: "own-and-owe" },
      {
        kind: "text",
        text: "The house and the car aren't on the own list. While you're still paying for them, the bank can take them back if the payments stop, so only the part you've paid off is yours. Owing isn't bad in itself, as long as the payments fit and leave room for your goals. These two lists are your [[balance sheet|balance-sheet]].",
      },
    ],
  },
  {
    slug: "where-money-goes",
    title: "Where your money goes",
    look: { field: "sage", sticker: "card" },
    blocks: [
      {
        kind: "text",
        text: "Every month, [[income|income]] comes in, mostly your pay, and [[expenses|expenses]] go out. A list of both is your [[income statement|income-statement]].",
      },
      { kind: "diagram", diagram: "money-in-and-out" },
      {
        kind: "text",
        text: "When everything that comes in goes right back out, that's living paycheck to paycheck. The rest of this walk is about getting out of it.",
      },
    ],
  },
  {
    slug: "the-work-and-spend-loop",
    title: "The loop most people are in",
    look: { field: "kraft", sticker: "calculator" },
    blocks: [
      { kind: "diagram", diagram: "work-and-spend-loop" },
      {
        kind: "text",
        text: "Then it starts over, five days a week or more, and time off goes to spending more just to recover. This is the [[rat race|rat-race]]. Most of us are in it. It doesn't have to be forever.",
      },
    ],
  },
  {
    slug: "think-like-an-investor",
    title: "Think like an investor",
    look: { field: "sage", sticker: "bars" },
    blocks: [
      {
        kind: "text",
        text: "The way out starts with how you think: like an investor, not only a spender.",
      },
      {
        kind: "text",
        text: "Investors aren't just rich people with stocks. Starting is easier, and can be smaller, than most people think.",
      },
      {
        kind: "text",
        text: "Over time, what you invest can pay you [[passive income|passive-income]]: money you don't have to work for. With enough of it, you could stop working someday, if you want to.",
      },
    ],
  },
  {
    slug: "the-lazy-way-out",
    title: "The lazy way out",
    look: { field: "gold", sticker: "coins" },
    blocks: [
      {
        kind: "text",
        text: 'So how do you get out? The lazy way. A famous quote calls compound interest "the greatest invention the world has ever produced" and credits Einstein. There\'s no record he said it: the line goes back to at least 1916, probably to an ad.',
      },
      {
        kind: "text",
        text: "Money you save or invest earns a [[return|return]]. Then that return earns a return too. That's [[compound growth|compound-growth]], and it's easier to see than to explain.",
      },
      {
        kind: "reveal",
        summary: "See the formula, if you want it",
        text: "A = P × (1 + r ÷ n)^(n × t). P is what you put in, r is the yearly rate, n is how many times a year the growth is added, and t is the years. A is what you end up with.",
      },
    ],
  },
  {
    slug: "a-hundred-dollars-for-two-years",
    title: "$100 for two years",
    look: { field: "mint", sticker: "coins" },
    blocks: [
      {
        kind: "text",
        text: "Say you put $100 in the bank at 10% interest and leave it alone. After a year you have $110, since 10% of $100 is $10.",
      },
      { kind: "diagram", diagram: "hundred-dollars" },
      {
        kind: "reveal",
        summary: "How much after two years? Guess, then tap.",
        text: "$121, not $120. The second year's 10% is on the whole $110, so it earns $11. Your interest earned interest: that's [[compound growth|compound-growth]]. It isn't a trick. It's just how it works.",
      },
    ],
  },
  {
    slug: "starting-at-35",
    title: "Starting at 35",
    look: { field: "deep", sticker: "bars" },
    blocks: [
      {
        kind: "text",
        text: "Now bigger. You're 35, and you put $1,000 a year into an account that grows about 8% a year, a common long-run average, until you're 65.",
      },
      {
        kind: "growth",
        deposit: 1000,
        frequency: "yearly",
        depositYears: 30,
        years: 30,
        yearlyReturn: 0.08,
        startAge: 35,
      },
      {
        kind: "text",
        text: "That's about four times what you put in, for doing nothing but leaving it alone. Not bad.",
      },
    ],
  },
  {
    slug: "start-early-then-stop",
    title: "Start early, then stop",
    look: { field: "gold", sticker: "jar" },
    blocks: [
      {
        kind: "text",
        text: "This time, start at 25. Put in $1,000 a year for just 10 years, then stop adding and leave it alone until 65.",
      },
      {
        kind: "growth",
        deposit: 1000,
        frequency: "yearly",
        depositYears: 10,
        years: 40,
        yearlyReturn: 0.08,
        startAge: 25,
      },
      {
        kind: "text",
        text: "A third of the money in, and more out: over 15 times what you put in. The difference is time. That's why starting early matters most.",
      },
    ],
  },
  {
    slug: "a-little-every-month",
    title: "A little every month",
    look: { field: "deep", sticker: "coins" },
    blocks: [
      {
        kind: "text",
        text: "Last one. From 25 to 65, put $200 a month into an [[index fund|index-fund]] that follows the [[stock|stock]] market. Say it grows 11% a year, close to what the [[S&P 500|s-and-p-500]] has averaged over the long run, with ups and downs along the way.",
      },
      {
        kind: "growth",
        deposit: 200,
        frequency: "monthly",
        depositYears: 40,
        years: 40,
        yearlyReturn: 0.11,
        startAge: 25,
      },
      {
        kind: "text",
        text: "Even after [[inflation|inflation]], that's real money for a goal: a dream home, months of travel, or retiring early and never having to work again.",
      },
    ],
  },
  {
    slug: "the-way-out",
    title: "The way out",
    look: { field: "green", sticker: "key" },
    blocks: [
      { kind: "diagram", diagram: "money-works-loop" },
      {
        kind: "text",
        text: "Build enough passive income and the loop changes: you wake up, do what serves you, and your money keeps making money, as long as you don't spend it all.",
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
    look: { field: "deep", sticker: "bars" },
    blocks: [
      {
        kind: "text",
        text: "Here's the [[cash flow|cash-flow]] of three kinds of households, redrawn from the book Rich Dad Poor Dad.",
      },
      { kind: "diagram", diagram: "three-households" },
      {
        kind: "text",
        text: "Living paycheck to paycheck, every dollar goes to getting by, and debt can grow on itself, compounding the wrong way. That's rarely the person's fault. In the middle, much of the pay goes straight out to loans. People who build wealth buy [[assets|asset]] first, and what those pay them keeps growing.",
      },
    ],
  },
  {
    slug: "where-to-begin",
    title: "Sounds too easy? Start here",
    look: { field: "ink", sticker: "flag" },
    blocks: [
      {
        kind: "text",
        text: "It's 30 or 40 years of waiting, so it's hard to put first. Start small, and start now:",
      },
      {
        kind: "list",
        items: [
          "Think like an investor, not only a spender.",
          "Make a budget, so you know where your money goes.",
          "Pay yourself first, so saving happens before spending.",
        ],
      },
      {
        kind: "text",
        text: "And believe you can. If you think wealth isn't for people like you, it never starts. It is for you.",
      },
    ],
  },
  {
    slug: "know-where-it-goes",
    title: "Know where it goes",
    look: { field: "kraft", sticker: "calculator" },
    blocks: [
      {
        kind: "text",
        text: "People who build wealth know where their money goes. You can't grow what you don't measure, so start with a [[budget|budget]]: a plan for each dollar of your pay.",
      },
      { kind: "diagram", diagram: "where-pay-goes" },
      {
        kind: "text",
        text: "Finding an extra $200 a month can feel impossible, especially in school or with kids. Start small: cancel a streaming service you barely use, and take a list to the grocery store instead of buying on a whim. Little things add up.",
      },
    ],
  },
  {
    slug: "pay-yourself-first",
    title: "Pay yourself first",
    look: { field: "gold", sticker: "jar" },
    blocks: [
      { kind: "diagram", diagram: "pay-yourself-first" },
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
    title: "You've got this",
    look: { field: "ink", sticker: "flag" },
    blocks: [
      {
        kind: "text",
        text: "This can feel like a lot, and that's normal. Anyone can do it, and it starts with believing you can.",
      },
      {
        kind: "text",
        text: "There's no end of money advice in books and online. Get curious, find what works for you, and pick a topic to go deeper.",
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
