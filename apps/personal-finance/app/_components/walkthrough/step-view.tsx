import Link from "next/link";
import { Band } from "@/app/_components/band";
import { Sticker } from "@/app/_components/sticker";
import { TopicTile } from "@/app/_components/topic-tile";
import { Word } from "@/app/_components/word";
import { STEPS, textParts } from "@/src/content/steps";
import { TOPICS } from "@/src/content/topics";
import { StepDiagram } from "./diagrams";
import { GrowthExample } from "./growth-example";
import { StepShell } from "./step-shell";

type Step = (typeof STEPS)[number];

// The first step lives at /start, the rest at /start/<slug> (KTD11).
export function stepPath(index: number): `/${string}` {
  const step = STEPS[index];
  return index === 0 || !step ? "/start" : `/start/${step.slug}`;
}

function Text({ text }: { text: string }) {
  return (
    <p>
      {textParts(text).map((part) =>
        "word" in part ? (
          <Word key={part.word} slug={part.word}>
            {part.text}
          </Word>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}

function Block({ step, block }: { step: Step; block: Step["blocks"][number] }) {
  switch (block.kind) {
    case "text":
      return <Text text={block.text} />;
    case "list":
      return (
        <ul className="list-disc space-y-2 pl-6">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "diagram":
      return <StepDiagram diagram={block.diagram} />;
    case "reveal":
      // A native disclosure, so it opens before the page's code loads, and a swipe that starts
      // on it doesn't change the step.
      return (
        <details data-swipe-ignore className="rounded-xl bg-muted px-4.5 py-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4">
            {block.summary}
          </summary>
          <div className="pb-3">
            <Text text={block.text} />
          </div>
        </details>
      );
    case "growth":
      return (
        <GrowthExample
          id={step.slug}
          deposit={block.deposit}
          frequency={block.frequency}
          depositYears={block.depositYears}
          years={block.years}
          yearlyReturn={block.yearlyReturn}
          startAge={block.startAge}
        />
      );
    case "link":
      return (
        <Link
          href={`/${block.slug}`}
          className="inline-flex min-h-11 items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4"
        >
          {block.label}
        </Link>
      );
    case "topics":
      return (
        <ul className="grid gap-3.5 sm:grid-cols-2">
          {TOPICS.map((topic, i) => (
            <li key={topic.slug}>
              <TopicTile topic={topic} lean={i % 2 === 0 ? "left" : "right"} />
            </li>
          ))}
        </ul>
      );
  }
}

// A block's content names it: no two blocks in a step are the same.
function blockKey(block: Step["blocks"][number]): string {
  switch (block.kind) {
    case "text":
      return block.text;
    case "list":
      return block.items.join("|");
    case "diagram":
      return block.diagram;
    case "reveal":
      return block.summary;
    case "growth":
      return `growth-${block.frequency}-${block.deposit}`;
    case "link":
      return block.slug;
    case "topics":
      return "topics";
  }
}

// One step of the walkthrough: its place in the talk, its title, its blocks, and Back and Next.
export function StepView({ index }: { index: number }) {
  const step = STEPS[index];
  if (!step) return null;
  const previous = index > 0 ? stepPath(index - 1) : null;
  const nextStep = STEPS[index + 1];
  const next = nextStep ? stepPath(index + 1) : null;

  return (
    <StepShell previous={previous} next={next}>
      <article>
        <Band
          look={step.look}
          seed={step.slug}
          top={
            <div className="flex min-h-11 items-center justify-between gap-4">
              {previous ? (
                <Link
                  href={previous}
                  className="inline-flex min-h-11 items-center font-extrabold underline decoration-3 underline-offset-4"
                >
                  Back
                </Link>
              ) : (
                <span />
              )}
              <p
                data-pill
                className="rounded-full px-4 py-1.5 font-extrabold text-base"
              >
                Step {index + 1} of {STEPS.length}
              </p>
            </div>
          }
          art={
            step.look.sticker && (
              <Sticker name={step.look.sticker} width={92} lean="right" />
            )
          }
        >
          <h1 data-step-heading tabIndex={-1} data-type="page-title">
            {step.title}
          </h1>
        </Band>
        <div className="space-y-6 px-6 pt-2 pb-10">
          {step.blocks.map((block) => (
            <Block key={blockKey(block)} step={step} block={block} />
          ))}
          {nextStep && next && (
            <Link
              href={next}
              data-raised
              className="flex min-h-15 items-center justify-center rounded-full bg-primary px-6 text-center font-extrabold text-lg text-primary-foreground"
            >
              Next: {nextStep.title}
            </Link>
          )}
        </div>
      </article>
    </StepShell>
  );
}
