"use client";

import { ToggleGroup, ToggleGroupItem } from "@repo/ui/components/toggle-group";

// A choice of two or three, as the design system's toggle: dollars or a percent, a 30- or
// 15-year loan, filing single or jointly. Exactly one is always picked. An option shown as a
// symbol, such as $, has its name spoken instead.
export function ChoiceSwitch<Value extends string>({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string;
  options: readonly { value: Value; label: string; name?: string }[];
  value: Value;
  onValueChange: (value: Value) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="choice"
      size="lg"
      className="flex-wrap"
      value={[value]}
      onValueChange={(values) => {
        const picked = options.find((option) => option.value === values[0]);
        if (picked) onValueChange(picked.value);
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          aria-label={option.name}
          className="min-h-11 min-w-11"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export const UNIT_OPTIONS = [
  { value: "dollars", label: "$", name: "Dollars" },
  { value: "percent", label: "%", name: "Percent" },
] as const;
