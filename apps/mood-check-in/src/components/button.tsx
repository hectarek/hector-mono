import type { ComponentProps } from "react";

// The app's one button, in five looks: two pills 44px tall; a compact pill for the header's
// corner, 36px tall on phones so it takes no row of its own, full size from md; a 44px round
// icon button; and an inline text link. Each look is a whole class list, so the design lint can
// read it, and a caller can't restyle it: a new look goes here.
const looks = {
  primary:
    "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4.5 text-sm font-semibold whitespace-nowrap text-primary-foreground outline-none select-none hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  secondary:
    "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-muted px-4.5 text-sm font-semibold whitespace-nowrap outline-none select-none hover:bg-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  compact:
    "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-muted px-3 text-xs font-semibold whitespace-nowrap outline-none select-none hover:bg-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 md:h-11 md:px-4.5 md:text-sm",
  icon: "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  link: "inline cursor-pointer rounded-sm font-medium text-foreground underline underline-offset-4 outline-none hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
} as const;

type ButtonProps = Omit<ComponentProps<"button">, "className" | "type"> & {
  look?: keyof typeof looks;
};

export function Button({ look = "primary", ...props }: ButtonProps) {
  return <button type="button" className={looks[look]} {...props} />;
}
