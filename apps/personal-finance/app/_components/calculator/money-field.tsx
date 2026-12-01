import { Input } from "@repo/ui/components/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ui/components/popover";
import { Slider } from "@repo/ui/components/slider";
import { cn } from "@repo/ui/lib/utils";
import type { ReactNode } from "react";
import type { Example } from "@/src/finance/assumptions";
import {
  formatDate,
  formatDollars,
  formatMonths,
  formatPercent,
  formatYears,
} from "@/src/finance/format";
import {
  type FieldRule,
  type FieldUnit,
  parseField,
  rangeText,
} from "@/src/finance/parse";

type MoneyFieldProps = {
  id: string;
  label: string;
  rule: FieldRule;
  value: string;
  onValueChange: (text: string) => void;
  invalid: boolean;
  // The example value with its source and the day it was checked (R15), or null for a field
  // whose example is to leave it empty (its hint says so).
  example: Example | null;
  // More about the field, behind its info button with the range and the example: what an empty
  // optional field means, or a rule a reader needs only sometimes.
  hint?: ReactNode;
  // Controls that belong to the field, beside its slider: dollars or a percent, quick picks.
  children?: ReactNode;
  // A slider over the values most people try, for learning by doing (R27), on the main fields
  // only. The field still takes anything in its range; past the slider's ends it rests at its end.
  slider?: { min: number; max: number; step: number };
};

// One calculator field on one line (U15): its label and info button, then its input with the
// unit beside it as plain text (not an InputGroup addon, whose fixed height would need its own
// size; KTD16). Its range, example, source and date sit behind the info button, and a screen
// reader hears them with the field. A slider, a switch or quick picks go under the line on a
// phone and between the label and the input from 1024px. A plain text field with a decimal
// keypad, outside any form, so Enter submits nothing and nothing typed goes anywhere (KTD12).
export function MoneyField({
  id,
  label,
  rule,
  value,
  onValueChange,
  invalid,
  example,
  hint,
  children,
  slider,
}: MoneyFieldProps) {
  const extras =
    slider || children ? (
      <>
        {slider && (
          <div className="min-w-32 flex-1">
            <FieldSlider
              label={label}
              unit={rule.unit}
              range={slider}
              value={value}
              onValueChange={onValueChange}
            />
          </div>
        )}
        {children}
      </>
    ) : null;
  return (
    <FieldRow
      label={
        <label htmlFor={id} className="font-extrabold leading-tight">
          {label}
        </label>
      }
      info={
        <FieldInfo label={label}>
          <p className="font-extrabold">From {rangeText(rule)}.</p>
          {example && (
            <p>
              <ExampleLine example={example} unit={rule.unit} />
            </p>
          )}
          {hint && <p>{hint}</p>}
        </FieldInfo>
      }
      extras={extras}
    >
      {rule.unit === "dollars" && <span>$</span>}
      <div className={INPUT_WIDTH[rule.unit]}>
        <Input
          id={id}
          data-size="lg"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={`${id}-about`}
          className="w-full"
        />
      </div>
      {rule.unit === "percent" && <span>%</span>}
      {rule.unit === "years" && <span>years</span>}
      {rule.unit === "months" && <span>months</span>}
      <span id={`${id}-about`} className="sr-only">
        From {rangeText(rule)}.
        {example && ` ${exampleText(example, rule.unit)}`}
        {hint && <> {hint}</>}
      </span>
    </FieldRow>
  );
}

// Wide enough for the longest value a reader is likely to type in each unit.
const INPUT_WIDTH: Record<FieldUnit, string> = {
  dollars: "w-32",
  percent: "w-20",
  years: "w-16",
  months: "w-16",
};

// A row of a FieldGroup: the label and its info button, the control at the line's end, and
// anything else under the line on a phone or in the middle of it from 1024px. A row with
// something in the middle keeps its label to a fixed width there, so the sliders line up.
export function FieldRow({
  label,
  info,
  extras,
  children,
}: {
  label: ReactNode;
  info?: ReactNode;
  extras?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-border border-t-2 py-2 first:border-t-0">
      <div
        className={cn(
          "flex min-h-12 min-w-0 flex-1 items-center gap-1",
          extras && "lg:w-52 lg:flex-none",
        )}
      >
        {label}
        {info}
      </div>
      {extras && (
        <div className="order-last flex basis-full flex-wrap items-center gap-3 lg:order-none lg:min-w-0 lg:flex-1 lg:basis-0">
          {extras}
        </div>
      )}
      {children && (
        <div className="flex items-center gap-2 font-extrabold">{children}</div>
      )}
    </div>
  );
}

// A calculator's fields, in a sunken well with a title, one row each, divided by lines.
export function FieldGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl bg-muted px-3.5 pt-3 pb-1">
      <h2 className="font-extrabold font-heading text-xl">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

// A field's info button: a popover that opens on hover with a pointer and on a tap, with the
// field's range, example and source (U15). Its text is also the field's description, so a screen
// reader hears it without opening it.
export function FieldInfo({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        render={
          <button
            type="button"
            aria-label={`About ${label.toLowerCase()}`}
            className="-mx-1.5 inline-flex size-11 shrink-0 items-center justify-center"
          />
        }
      >
        <span
          aria-hidden="true"
          className="inline-flex size-7 items-center justify-center rounded-full border-3 border-foreground bg-card font-extrabold font-heading text-base"
        >
          i
        </span>
      </PopoverTrigger>
      <PopoverContent>
        <div className="space-y-1.5">{children}</div>
      </PopoverContent>
    </Popover>
  );
}

function ExampleLine({ example, unit }: { example: Example; unit: FieldUnit }) {
  return (
    <>
      Example: {shownValue(example.value, unit)}
      {example.judgment && ", a starting guess"}
      {example.note && `, ${example.note}`}
      {example.source && (
        <>
          {" ("}
          <a
            href={example.source.url}
            className="underline decoration-2 decoration-accent underline-offset-4"
          >
            {example.source.name}
          </a>
          )
        </>
      )}
      . Checked {formatDate(example.checked)}.
    </>
  );
}

// The example line as plain text, for the field's description.
function exampleText(example: Example, unit: FieldUnit): string {
  const guess = example.judgment ? ", a starting guess" : "";
  const note = example.note ? `, ${example.note}` : "";
  const source = example.source ? ` (${example.source.name})` : "";
  return `Example: ${shownValue(example.value, unit)}${guess}${note}${source}. Checked ${formatDate(example.checked)}.`;
}
function shownValue(value: number, unit: FieldUnit): string {
  if (unit === "dollars") return formatDollars(value);
  if (unit === "percent") return formatPercent(value);
  if (unit === "months") return formatMonths(value);
  return formatYears(value);
}

function FieldSlider({
  label,
  unit,
  range,
  value,
  onValueChange,
}: {
  label: string;
  unit: FieldUnit;
  range: { min: number; max: number; step: number };
  value: string;
  onValueChange: (text: string) => void;
}) {
  const reading = parseField(value, unit);
  const at =
    reading.kind === "number"
      ? Math.min(Math.max(reading.value, range.min), range.max)
      : range.min;
  return (
    <Slider
      min={range.min}
      max={range.max}
      step={range.step}
      // A list of one: the shared Slider draws a thumb per value, and two for a lone number.
      value={[at]}
      onValueChange={(next) => {
        const picked = Array.isArray(next) ? next[0] : next;
        if (typeof picked === "number") {
          onValueChange(
            unit === "dollars"
              ? picked.toLocaleString("en-US")
              : String(picked),
          );
        }
      }}
      getAriaLabel={() => `Slide to set ${label.toLowerCase()}`}
      getAriaValueText={(_formatted, shown) => shownValue(shown, unit)}
    />
  );
}
