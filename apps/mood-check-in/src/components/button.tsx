import type { ComponentProps } from "react";

// The app's one button, in three looks: a pill 44px tall. Each look is a whole class list, so
// the design lint can read it, and a caller can't restyle it: a new look goes here.
const looks = {
  primary:
    "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4.5 text-sm font-semibold whitespace-nowrap text-primary-foreground outline-none select-none hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  secondary:
    "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-muted px-4.5 text-sm font-semibold whitespace-nowrap outline-none select-none hover:bg-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  quiet:
    "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-3 text-sm font-semibold whitespace-nowrap underline underline-offset-4 outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
} as const;

type ButtonProps = Omit<ComponentProps<"button">, "className" | "type"> & {
  look?: keyof typeof looks;
};

export function Button({ look = "primary", ...props }: ButtonProps) {
  return <button type="button" className={looks[look]} {...props} />;
}
