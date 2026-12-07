import { cn } from "@repo/ui/lib/utils";
import { ArrowRight, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";

type AxesProps = {
  children: ReactNode;
  /** "wide-only" hides the labels on a phone, where the quadrant map carries them. */
  labels?: "always" | "wide-only";
};

/** The meter's two axes: energy runs up, pleasantness runs right. */
export function Axes({ children, labels = "always" }: AxesProps) {
  const shown = labels === "wide-only" ? "hidden md:flex" : "flex";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <p
        className={cn(
          "items-center gap-1 text-xs font-medium text-muted-foreground",
          shown,
        )}
      >
        <ArrowUp aria-hidden className="size-3.5" />
        More energy
      </p>
      {children}
      <p
        className={cn(
          "items-center justify-end gap-1 text-xs font-medium text-muted-foreground",
          shown,
        )}
      >
        More pleasant
        <ArrowRight aria-hidden className="size-3.5" />
      </p>
    </div>
  );
}
