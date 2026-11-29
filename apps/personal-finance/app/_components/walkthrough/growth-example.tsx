"use client";

import { cn } from "@repo/ui/lib/utils";
import { useState } from "react";
import { MoneyField } from "@/app/_components/calculator/money-field";
import { ResultSentence } from "@/app/_components/calculator/result-sentence";
import { Sticker } from "@/app/_components/sticker";
import { formatDollars } from "@/src/finance/format";
import {
  DEPOSIT_RULE,
  type DepositFrequency,
  GROWTH_PURPOSE,
  growth,
  roundedGrowth,
} from "@/src/finance/growth";
import { checkField } from "@/src/finance/parse";

// One of the talk's growth examples, live (R8): it opens on the talk's numbers, offers one field,
// the deposit, so the step keeps to three things on screen (R6), and runs the same math as
// /compound-growth, so the two never disagree. Swipes that start on it don't change the step.
export function GrowthExample({
  id,
  deposit,
  frequency,
  depositYears,
  years,
  yearlyReturn,
  startAge,
}: {
  id: string;
  deposit: number;
  frequency: DepositFrequency;
  depositYears: number;
  years: number;
  yearlyReturn: number;
  startAge: number;
}) {
  const [text, setText] = useState(deposit.toLocaleString("en-US"));
  // The last deposit that worked, so the jars keep their shape while the field is being fixed.
  const [lastDeposit, setLastDeposit] = useState(deposit);
  const check = checkField(DEPOSIT_RULE, text, GROWTH_PURPOSE);
  const change = (next: string) => {
    setText(next);
    const nextCheck = checkField(DEPOSIT_RULE, next, GROWTH_PURPOSE);
    if (nextCheck.ok) setLastDeposit(nextCheck.value ?? 0);
  };

  const { putIn, total } = roundedGrowth(
    growth({
      start: 0,
      deposit: lastDeposit,
      frequency,
      years,
      depositYears,
      rate: yearlyReturn,
      inflation: null,
    }),
  );
  const sentence = check.ok
    ? `At ${startAge + years}, you'd have about ${formatDollars(total)}, from ${formatDollars(putIn)} you put in.`
    : check.problem;

  return (
    <div data-swipe-ignore className="space-y-4">
      <Jars
        putIn={putIn}
        total={total}
        age={startAge + years}
        hidden={!check.ok}
      />
      <ResultSentence message={sentence} shown={!check.ok} />
      <MoneyField
        id={`${id}-deposit`}
        label={
          frequency === "monthly"
            ? "Each month you put in"
            : "Each year you put in"
        }
        rule={DEPOSIT_RULE}
        value={text}
        onValueChange={change}
        invalid={!check.ok}
        example={null}
      />
    </div>
  );
}

// What went in and what it grew to, as two jars on gold, sized by area to the amounts (the
// smaller never under 48px, the sticker's least width), each with its amount on a cream label.
// The sentence says the same to a screen reader, so the picture is hidden from one. While the
// field is wrong the jars keep their place and the labels hide their numbers.
function Jars({
  putIn,
  total,
  age,
  hidden,
}: {
  putIn: number;
  total: number;
  age: number;
  hidden: boolean;
}) {
  const big = 148;
  const share = total > 0 ? Math.min(putIn / total, 1) : 1;
  const small = Math.max(48, Math.round(big * Math.sqrt(share)));
  const label = "rounded-lg bg-card px-4 pt-1.5 pb-1 text-center leading-tight";
  return (
    <div
      aria-hidden="true"
      data-field="gold"
      data-raised
      className="flex items-end justify-center gap-3 rounded-xl px-3 pt-5 pb-5"
    >
      <div className="flex flex-col items-center">
        <Sticker name="jar" width={small} lean="left" full={0.8} />
        <p data-raised data-lean="left" className={label}>
          <span className="block text-base">You put in</span>
          <span
            data-type="amount-md"
            className={cn("block", hidden && "invisible")}
          >
            {formatDollars(putIn)}
          </span>
        </p>
      </div>
      <div className="flex flex-col items-center">
        <Sticker name="jar" width={big} lean="right" full={0.9} />
        <p data-raised data-lean="right" className={label}>
          <span className="block text-base">At {age} you&apos;d have</span>
          <span
            data-type="amount-lg"
            className={cn("block", hidden && "invisible")}
          >
            {formatDollars(total)}
          </span>
        </p>
      </div>
    </div>
  );
}
