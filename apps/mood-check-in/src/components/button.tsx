import type { ComponentProps } from "react";

// The app's one button, in three looks. Each look is a whole class list, so the design lint
// can read it, and a caller can't restyle it: a new look goes here.
const looks = {
  primary:
    "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-transparent bg-primary px-2.5 text-sm font-medium whitespace-nowrap text-primary-foreground outline-none select-none hover:bg-primary/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  outline:
    "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium whitespace-nowrap outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  quiet:
    "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-transparent px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none select-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
} as const;

type ButtonProps = Omit<ComponentProps<"button">, "className" | "type"> & {
  look?: keyof typeof looks;
};

export function Button({ look = "primary", ...props }: ButtonProps) {
  return <button type="button" className={looks[look]} {...props} />;
}
