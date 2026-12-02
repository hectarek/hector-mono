import Image from "next/image";
import type { ReactNode } from "react";
import { Sticker } from "@/app/_components/sticker";
import type { Look, StickerName } from "@/src/content/look";
import { PARTS, type STEPS } from "@/src/content/steps";
import { formatDollars } from "@/src/finance/format";

type Drawing = Extract<
  (typeof STEPS)[number]["picture"],
  { kind: "drawing" }
>["drawing"];

type Field = Look["field"];

// The talk's slides, redrawn in the site's look with each slide's layout kept (U14, H9): what
// sits side by side on a slide sits side by side here, and stacks in reading order on a phone
// where it wouldn't fit. Every label is real text, so a slide reads without its colours, before
// the page's code loads, and to a screen reader; drawings that carry meaning have words that say
// the same.

// A slide's frame: the cream card a slide's picture sits on.
function Frame({ children }: { children: ReactNode }) {
  return (
    <figure
      data-raised
      className="rounded-xl border-3 border-foreground bg-card p-4 sm:p-6"
    >
      {children}
    </figure>
  );
}

// A sticker on its own field of colour, with what it stands for under it.
function Labelled({
  sticker,
  label,
  width = 56,
  lean = "left",
}: {
  sticker: StickerName;
  label: string;
  width?: number;
  lean?: "left" | "right";
}) {
  return (
    <li className="flex flex-col items-center gap-1">
      <Sticker name={sticker} width={width} lean={lean} />
      <span className="text-center font-semibold text-sm">{label}</span>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 2: the talk's four parts, two by two.

function Parts() {
  return (
    <Frame>
      <ol className="grid grid-cols-2 gap-3">
        {PARTS.map((part, index) => (
          <li
            key={part}
            className="flex flex-col items-center gap-2 rounded-xl bg-muted px-2 py-3 text-center"
          >
            <span
              data-field="green"
              data-type="amount-md"
              className="flex size-11 items-center justify-center rounded-full"
            >
              {index + 1}
            </span>
            <span className="font-semibold text-base leading-snug">{part}</span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slides 3 and 18: three points, each a name and a line.

function Points({
  points,
}: {
  points: readonly { label: string; text: string; field: Field }[];
}) {
  return (
    <Frame>
      <ul className="space-y-3">
        {points.map((point) => (
          <li
            key={point.label}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <strong
              data-field={point.field}
              className="rounded-full px-4 py-1 font-extrabold"
            >
              {point.label}
            </strong>
            <span>{point.text}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 4: six goals, three by two. The ones easy to draw are stickers; the others are photos
// under the Unsplash License, which allows this use without credit (H9). They're credited
// anyway, under the slide.

type Goal =
  | { label: string; field: Field; sticker: StickerName }
  | { label: string; photo: { src: string; alt: string } };

const GOALS: readonly Goal[] = [
  { label: "Travel", field: "mint", sticker: "umbrella" },
  { label: "More school", field: "kraft", sticker: "grad-cap" },
  {
    label: "A child",
    photo: {
      src: "/walkthrough/family.jpg",
      alt: "Two parents walking hand in hand with their toddler",
    },
  },
  {
    label: "A comfortable retirement",
    photo: {
      src: "/walkthrough/retirement.jpg",
      alt: "An older man kissing his wife's cheek by the sea",
    },
  },
  { label: "A car", field: "sage", sticker: "car" },
  { label: "A home", field: "green", sticker: "house" },
];

function Goals() {
  return (
    <Frame>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GOALS.map((goal, index) => (
          <li key={goal.label} className="space-y-1.5">
            {"photo" in goal ? (
              <Image
                src={goal.photo.src}
                alt={goal.photo.alt}
                width={960}
                height={640}
                sizes="(min-width: 640px) 240px, 45vw"
                className="aspect-3/2 w-full rounded-xl object-cover"
              />
            ) : (
              <div
                data-field={goal.field}
                className="flex aspect-3/2 items-center justify-center rounded-xl"
              >
                <Sticker
                  name={goal.sticker}
                  width={64}
                  lean={index % 2 === 0 ? "left" : "right"}
                />
              </div>
            )}
            <p className="text-center font-semibold text-base">{goal.label}</p>
          </li>
        ))}
      </ul>
      <figcaption className="mt-3 text-right text-muted-foreground text-sm">
        Photos: Jakob Owens and Esther Ann, on Unsplash
      </figcaption>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slides 5 and 6: what you own and what you owe, side by side, and the house moving across once
// it's paid off. Under slide 6, how much of a house still being paid for is already yours: what
// net worth counts (H11).

function SideBox({
  field,
  title,
  label,
  children,
}: {
  field: Field;
  title: string;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div data-field={field} className="flex min-h-52 flex-col rounded-xl p-3">
      <p className="font-extrabold">{title}</p>
      <ul className="flex flex-1 flex-wrap content-center items-start justify-center gap-x-2 gap-y-3 py-3">
        {children}
      </ul>
      <p className="self-end font-extrabold font-heading text-lg">{label}</p>
    </div>
  );
}

function OwnAndOwe() {
  return (
    <Frame>
      <div className="grid grid-cols-2 gap-3">
        <SideBox field="green" title="Things you own" label="Assets">
          <Labelled sticker="money-bag" label="Savings" width={50} />
          <Labelled sticker="bars" label="Stocks" width={52} lean="right" />
        </SideBox>
        <SideBox field="kraft" title="Things you owe" label="Liabilities">
          <Labelled sticker="house" label="A house" width={52} />
          <Labelled
            sticker="card"
            label="A credit card"
            width={52}
            lean="right"
          />
          <Labelled sticker="car" label="A car" width={56} />
        </SideBox>
      </div>
    </Frame>
  );
}

// A curved arrow from the owe side back to the own side.
function MovesAcross() {
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 300 52"
        aria-hidden="true"
        focusable="false"
        className="h-auto w-full max-w-sm"
      >
        <path
          d="M252,6 C214,52 92,52 52,12 M52,12 L54.5,25 M52,12 L65,14.5"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="font-extrabold">Once it&apos;s paid off, it moves across</p>
    </div>
  );
}

const HOUSE = { value: 300_000, owed: 250_000 };

function PaidOff() {
  const yours = HOUSE.value - HOUSE.owed;
  return (
    <Frame>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <SideBox field="green" title="Things you own" label="Assets">
            <Labelled sticker="house" label="A paid-off house" width={60} />
          </SideBox>
          <SideBox field="kraft" title="Things you owe" label="Liabilities" />
        </div>
        <MovesAcross />
        <div className="space-y-2.5 rounded-xl bg-muted p-3.5">
          <p className="font-extrabold">
            Before then, part of it is already yours
          </p>
          <div
            aria-hidden="true"
            data-raised
            className="flex h-10 gap-1 overflow-hidden rounded-full"
          >
            <span
              className="bg-chart-1"
              data-share
              style={{ "--share": yours } as React.CSSProperties}
            />
            <span
              className="bg-chart-5"
              data-share
              style={{ "--share": HOUSE.owed } as React.CSSProperties}
            />
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-base">
            <li className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full bg-chart-1"
              />
              <span>
                Yours <strong>{formatDollars(yours)}</strong>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full bg-chart-5"
              />
              <span>
                Still owed <strong>{formatDollars(HOUSE.owed)}</strong>
              </span>
            </li>
          </ul>
          <p className="text-base">
            On a {formatDollars(HOUSE.value)} house with{" "}
            {formatDollars(HOUSE.owed)} left on the loan. Each payment moves a
            little more to your side.
          </p>
        </div>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 7: a balance sheet beside an income statement.

function Heading({ children }: { children: ReactNode }) {
  return <p className="font-extrabold">{children}</p>;
}

function Items({ items }: { items: readonly string[] }) {
  return (
    <ul className="text-base">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function TwoLists() {
  return (
    <Frame>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p data-type="tile-title" className="text-center">
            Balance sheet
          </p>
          <div className="grid min-h-36 grid-cols-2 rounded-xl border-2 border-foreground">
            <div className="space-y-1 p-3">
              <Heading>Assets</Heading>
              <Items items={["Some cash (maybe)"]} />
            </div>
            <div className="space-y-1 border-foreground border-l-2 p-3">
              <Heading>Liabilities</Heading>
              <Items items={["Mortgage", "Loans", "Credit card debt"]} />
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <p data-type="tile-title" className="text-center">
            Income statement
          </p>
          <div className="rounded-xl border-2 border-foreground">
            <div className="space-y-1 p-3">
              <Heading>Income</Heading>
              <Items items={["Salary"]} />
            </div>
            <div className="space-y-1 border-foreground border-t-2 p-3">
              <Heading>Expenses</Heading>
              <Items
                items={[
                  "Taxes",
                  "Mortgage or rent",
                  "Car and student loans",
                  "Credit card payments",
                ]}
              />
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slides 8 and 16: a day as a loop of four, round a circle, with its name in the middle. The
// four are in reading order in the page, and placed round the circle by the grid.

// A quarter-circle arrow, drawn for the loop's top left corner and turned for the others.
function Turn({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M10,42 Q10,10 40,10 M40,10 L31,4 M40,10 L31,16"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Where each of the four sits round the circle, written out so Tailwind sees the classes.
const LOOP_PLACE = [
  "col-start-1 row-start-2",
  "col-start-2 row-start-1",
  "col-start-3 row-start-2",
  "col-start-2 row-start-3",
] as const;

function Loop({
  name,
  field,
  steps,
}: {
  name: string;
  field: Field;
  steps: readonly [string, string, string, string];
}) {
  return (
    <Frame>
      <div className="mx-auto grid max-w-lg grid-cols-3 grid-rows-3 items-center gap-2 text-center">
        <ol className="contents">
          {steps.map((step, index) => (
            <li
              key={step}
              className={`${LOOP_PLACE[index]} font-semibold text-base leading-snug`}
            >
              {index + 1}. {step}
            </li>
          ))}
        </ol>
        <p
          data-field={field}
          className="col-start-2 row-start-2 rounded-xl px-2 py-3 font-extrabold font-heading text-lg leading-tight"
        >
          {name}
        </p>
        <Turn className="col-start-1 row-start-1 mx-auto size-12" />
        <Turn className="col-start-3 row-start-1 mx-auto size-12 rotate-90" />
        <Turn className="col-start-3 row-start-3 mx-auto size-12 rotate-180" />
        <Turn className="col-start-1 row-start-3 mx-auto size-12 -rotate-90" />
      </div>
      <p className="sr-only">Then back to 1.</p>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 10: the quote, with the name it's usually given struck out and the ad it came from.

function Quote() {
  return (
    <Frame>
      <blockquote
        data-field="ink"
        className="space-y-4 rounded-xl px-5 py-6 text-center"
      >
        <p data-type="page-title-sm" className="uppercase">
          &ldquo;Compound interest is the greatest invention the world has ever
          produced&rdquo;
        </p>
        <footer className="space-y-1 text-base">
          <p>
            <s className="decoration-3">Albert Einstein</s>
            <span className="sr-only">
              {" "}
              (struck out: he didn&apos;t say it)
            </span>
          </p>
          <p>Security Investment Co., in a 1916 newspaper ad</p>
        </footer>
      </blockquote>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 11: the compound interest formula, large, and the talk's verdict on it.

function Formula() {
  return (
    <Frame>
      <div className="space-y-3 text-center">
        <p data-field="green" data-raised className="rounded-xl px-4 py-6">
          <span
            aria-hidden="true"
            data-type="amount-hero"
            className="inline-flex items-center gap-2"
          >
            A = P(1 +
            <span className="inline-flex flex-col text-2xl leading-none">
              <span>r</span>
              <span className="border-current border-t-3">n</span>
            </span>
            )<sup className="-mt-6 text-3xl">nt</sup>
          </span>
          <span className="sr-only">
            A equals P times, 1 plus r over n, to the power of n times t.
          </span>
        </p>
        <p data-type="tile-title">Meh.</p>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 12: $100 now, $110 after a year, and a question mark that opens on $121.

function HundredDollars() {
  const box =
    "flex min-h-16 items-center justify-center rounded-xl border-3 border-foreground bg-muted";
  return (
    <Frame>
      <div className="space-y-4">
        <p className="text-center font-semibold">
          $100 saved for 2 years, at 10% a year
        </p>
        <ol className="grid grid-cols-3 gap-3 text-center">
          <li className="space-y-1.5">
            <p className="font-extrabold">Now</p>
            <p data-type="amount-md" className={box}>
              $100
            </p>
          </li>
          <li className="space-y-1.5">
            <p className="font-extrabold">After 1 year</p>
            <p data-type="amount-md" className={box}>
              $110
            </p>
          </li>
          <li className="space-y-1.5">
            <p className="font-extrabold">After 2 years</p>
            <details data-swipe-ignore className="group">
              <summary
                data-field="gold"
                data-raised
                className="flex min-h-16 cursor-pointer list-none items-center justify-center rounded-xl border-3 border-foreground group-open:hidden"
              >
                <span aria-hidden="true" data-type="amount-lg">
                  ?
                </span>
                <span className="sr-only">Guess, then tap to see</span>
              </summary>
              <p data-type="amount-md" className={box}>
                $121
              </p>
            </details>
          </li>
        </ol>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 17: three households' income statements over their balance sheets, with the path their
// money takes drawn through them, redrawn from Rich Dad Poor Dad (D3, R10). Each household has
// fixed row heights, so the path's points, in a 240-unit-wide box stretched to the household's
// width, land on the same rows at any width.

type Household = {
  name: string;
  income: readonly string[];
  expenses: readonly string[];
  assets: readonly string[];
  liabilities: readonly string[];
  path: string;
  arrow: string;
  says: string;
};

const HOUSEHOLDS: readonly Household[] = [
  {
    name: "Poor",
    income: ["Pay from a job"],
    expenses: ["Taxes", "Rent", "Food"],
    assets: [],
    liabilities: [],
    path: "M2,111 H80 C150,111 150,236 234,236",
    arrow: "M222,228 L234,236 L222,244",
    says: "Pay from a job goes straight back out to expenses.",
  },
  {
    name: "Middle class",
    income: ["Pay from a job"],
    expenses: ["Taxes", "Loan payments"],
    assets: [],
    liabilities: ["Mortgage", "Car loans", "Card debt"],
    path: "M2,111 H80 C2,140 0,420 110,420 C200,420 206,350 176,334 C140,312 150,216 234,214",
    arrow: "M222,206 L234,214 L222,222",
    says: "Pay from a job goes to the payments on what they owe.",
  },
  {
    name: "Rich",
    income: ["Rent from tenants", "Dividends", "Interest"],
    expenses: ["Taxes", "Mortgage"],
    assets: ["Property", "Stocks", "Bonds"],
    liabilities: ["Mortgage", "Loans"],
    path: "M40,414 C2,414 2,104 58,94",
    arrow: "M46,86 L58,94 L46,102",
    says: "What they own pays them their income.",
  },
];

function HouseholdBox({
  heading,
  items,
  className,
}: {
  heading: string;
  items: readonly string[];
  className: string;
}) {
  return (
    <div className={`px-2 pt-1 leading-6 ${className}`}>
      <p className="font-extrabold">{heading}</p>
      <Items items={items} />
    </div>
  );
}

function HouseholdView({ household }: { household: Household }) {
  return (
    <div className="mx-auto w-full max-w-xs">
      <p className="sr-only">
        {household.name}: {household.says}
      </p>
      <div aria-hidden="true" className="relative h-108 text-base">
        <p className="h-8 text-center font-extrabold font-heading text-xl">
          {household.name}
        </p>
        <p className="h-6 text-center font-semibold text-muted-foreground text-sm">
          Income statement
        </p>
        <div className="mx-auto w-9/10 rounded-lg border-2 border-foreground bg-card">
          <HouseholdBox
            heading="Income"
            items={household.income}
            className="h-27.5"
          />
          <HouseholdBox
            heading="Expenses"
            items={household.expenses}
            className="h-27.5 border-foreground border-t-2"
          />
        </div>
        <p className="h-6 text-center font-semibold text-muted-foreground text-sm">
          Balance sheet
        </p>
        <div className="mx-auto grid h-32 w-9/10 grid-cols-2 rounded-lg border-2 border-foreground bg-card">
          <HouseholdBox
            heading="Assets"
            items={household.assets}
            className="h-full"
          />
          <HouseholdBox
            heading="Liabilities"
            items={household.liabilities}
            className="h-full border-foreground border-l-2"
          />
        </div>
        <svg
          viewBox="0 0 240 432"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          <path
            d={`${household.path} ${household.arrow}`}
            fill="none"
            stroke="var(--pf-green)"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}

function Households() {
  return (
    <Frame>
      <div className="grid gap-8 lg:grid-cols-3 lg:gap-4">
        {HOUSEHOLDS.map((household) => (
          <HouseholdView key={household.name} household={household} />
        ))}
      </div>
      <figcaption className="mt-3 text-right text-muted-foreground text-sm">
        Redrawn from Rich Dad Poor Dad
      </figcaption>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 20: everything a paycheck is juggled between, then sorted into money in and money out.

const PAY = [
  { name: "Pay", into: true },
  { name: "Rent", into: false },
  { name: "Bills", into: false },
  { name: "Going out", into: false },
  { name: "Gifts", into: false },
] as const;

// Where each word floats over the photo, written out so Tailwind sees the classes.
const FLOAT = [
  "top-3 left-1/2 -translate-x-1/2",
  "top-10 left-3",
  "top-10 right-3",
  "top-24 left-2",
  "top-24 right-2",
] as const;

function SortYourPay() {
  return (
    <Frame>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative w-full sm:flex-1">
          <Image
            src="/walkthrough/juggling.jpg"
            alt="A woman juggling colored balls"
            width={960}
            height={960}
            sizes="(min-width: 640px) 300px, 90vw"
            className="aspect-square w-full rounded-xl object-cover"
          />
          <ul aria-label="Juggled" className="contents">
            {PAY.map((part, index) => (
              <li
                key={part.name}
                data-raised
                className={`absolute rounded-full bg-card px-3 py-0.5 font-semibold text-base ${FLOAT[index]}`}
              >
                {part.name}
              </li>
            ))}
          </ul>
        </div>
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          focusable="false"
          className="mx-auto size-12 rotate-90 sm:rotate-0"
        >
          <path
            d="M6,24 H40 M40,24 L30,14 M40,24 L30,34"
            fill="none"
            stroke="var(--foreground)"
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <ul aria-label="Sorted" className="w-full space-y-2 sm:flex-1">
          {PAY.map((part) => (
            <li key={part.name} className="flex items-center gap-3">
              <span
                className={
                  part.into
                    ? "flex-1 rounded-full bg-chart-1 px-4 py-1 font-semibold text-primary-foreground"
                    : "flex-1 rounded-full bg-muted px-4 py-1 font-semibold"
                }
              >
                {part.name}
              </span>
              <span
                aria-hidden="true"
                data-type="amount-lg"
                className="w-6 text-center"
              >
                {part.into ? "+" : "−"}
              </span>
              <span className="sr-only">
                {part.into ? "money in" : "money out"}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-3 text-right text-muted-foreground text-sm">
        Photo: alessy turenkov, on Unsplash
      </figcaption>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------
// Slide 21: the two orders a paycheck can go out in, marked no and yes.

function Order({
  mark,
  field,
  first,
  second,
  says,
}: {
  mark: "no" | "yes";
  field: Field;
  first: string;
  second: string;
  says: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div
        data-field={field}
        className="flex size-22 shrink-0 items-center justify-center rounded-xl"
      >
        <Sticker
          name={mark}
          width={50}
          lean={mark === "no" ? "left" : "right"}
        />
      </div>
      <ol className="min-w-40 flex-1 space-y-1.5">
        <li className="font-extrabold">Paycheck</li>
        <li className="rounded-full bg-muted px-4 py-0.5 font-semibold">
          <span aria-hidden="true">↓ </span>
          {first}
        </li>
        <li className="rounded-full bg-muted px-4 py-0.5 font-semibold">
          <span aria-hidden="true">↓ </span>
          {second}
        </li>
      </ol>
      <p className="basis-full font-extrabold font-heading text-xl sm:flex-1 sm:basis-0">
        {says}
      </p>
    </li>
  );
}

function PayYourselfFirst() {
  return (
    <Frame>
      <ul className="space-y-6">
        <Order
          mark="no"
          field="kraft"
          first="Expenses"
          second="Savings"
          says="Most people pay bills first"
        />
        <Order
          mark="yes"
          field="mint"
          first="Savings"
          second="Expenses"
          says="Pay yourself first!"
        />
      </ul>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------

export function SlideDrawing({ drawing }: { drawing: Drawing }) {
  switch (drawing) {
    case "parts":
      return <Parts />;
    case "why-care":
      return (
        <Points
          points={[
            {
              label: "Freedom",
              text: "Control over your life's choices",
              field: "green",
            },
            { label: "Security", text: "Ready for emergencies", field: "gold" },
            {
              label: "Opportunity",
              text: "Money for your future dreams",
              field: "mint",
            },
          ]}
        />
      );
    case "goals":
      return <Goals />;
    case "own-and-owe":
      return <OwnAndOwe />;
    case "paid-off":
      return <PaidOff />;
    case "two-lists":
      return <TwoLists />;
    case "rat-race":
      return (
        <Loop
          name="Most people's situation"
          field="kraft"
          steps={[
            "Wake up, go to bed",
            "Go to work",
            "Work hard, make money",
            "Get home tired, spend what you earned",
          ]}
        />
      );
    case "quote":
      return <Quote />;
    case "formula":
      return <Formula />;
    case "hundred-dollars":
      return <HundredDollars />;
    case "escape":
      return (
        <Loop
          name="How to escape"
          field="green"
          steps={[
            "Wake up, go to bed",
            "Do what serves you",
            "Money makes money",
            "Don't overspend, and your investments keep growing",
          ]}
        />
      );
    case "households":
      return <Households />;
    case "start-here":
      return (
        <Points
          points={[
            {
              label: "Think like an investor",
              text: "Not only like a spender",
              field: "green",
            },
            {
              label: "Make a budget",
              text: "Know where your money goes",
              field: "gold",
            },
            {
              label: "Pay yourself first",
              text: "Save before you spend, to build assets",
              field: "mint",
            },
          ]}
        />
      );
    case "sort-your-pay":
      return <SortYourPay />;
    case "pay-yourself-first":
      return <PayYourselfFirst />;
  }
}
