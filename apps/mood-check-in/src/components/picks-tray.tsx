import { Button } from "@repo/ui/components/button";
import { X } from "lucide-react";
import type { Feeling } from "../model/feelings";
import { maxPicks } from "../model/picks";

type PicksTrayProps = {
  picks: readonly Feeling[];
  /** Said when a fourth pick is refused; empty otherwise. */
  notice: string;
  onRemove: (feeling: Feeling) => void;
  /** Shown once all three are picked, for someone who closed the check-in without starting over. */
  onStartOver: () => void;
  onCheckIn: () => void;
};

/** The bar along the bottom: what's picked, and the buttons that start over and make the check-in. */
export function PicksTray({
  picks,
  notice,
  onRemove,
  onStartOver,
  onCheckIn,
}: PicksTrayProps) {
  return (
    <div className="sticky bottom-0 border-t border-border bg-background pb-safe">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
          {picks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing picked yet.</p>
          ) : (
            <ul aria-label="Your picks" className="flex flex-wrap gap-1.5">
              {picks.map((pick) => (
                <li key={pick.id} data-quadrant={pick.quadrant}>
                  <button
                    type="button"
                    aria-label={`Remove ${pick.word}`}
                    onClick={() => onRemove(pick)}
                    className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border px-2.5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span data-swatch className="size-2.5 rounded-full" />
                    {pick.word}
                    <X aria-hidden className="size-3.5 opacity-60" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p
            role="status"
            className="text-xs text-muted-foreground empty:hidden"
          >
            {notice}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 gap-2">
          {picks.length >= maxPicks && (
            <Button size="lg" variant="outline" onClick={onStartOver}>
              Start over
            </Button>
          )}
          <Button size="lg" disabled={picks.length === 0} onClick={onCheckIn}>
            Check in
          </Button>
        </div>
      </div>
    </div>
  );
}
