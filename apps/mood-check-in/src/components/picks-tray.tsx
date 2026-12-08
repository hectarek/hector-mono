import { X } from "lucide-react";
import type { Feeling } from "../model/feelings";
import { maxPicks } from "../model/picks";
import { Button } from "./button";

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
    <section
      id="check-in"
      tabIndex={-1}
      aria-label="Your check-in"
      className="sticky bottom-0 border-t border-border bg-background pb-safe outline-none"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {picks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing picked yet.</p>
          ) : (
            // One row on a phone, whatever the words: 12px text, and the quadrant's dot doubles as
            // the remove mark, which fits any three words at 375px (the three longest, 86, 84 and
            // 79px, plus 28px of padding, mark and border each); narrower than that, a long word
            // ends in "…" rather than wrapping. Tapping a chip removes it.
            <ul
              aria-label="Your picks"
              className="flex gap-1 sm:flex-wrap sm:gap-1.5"
            >
              {picks.map((pick) => (
                <li
                  key={pick.id}
                  data-quadrant={pick.quadrant}
                  className="flex min-w-0"
                >
                  <button
                    type="button"
                    aria-label={`Remove ${pick.word}`}
                    onClick={() => onRemove(pick)}
                    className="flex h-8 min-w-0 cursor-pointer items-center gap-0.5 rounded-full border border-border bg-muted pr-1 pl-1.5 text-xs font-medium outline-none hover:bg-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:h-8.5 sm:gap-1.5 sm:pr-1.5 sm:pl-3 sm:text-sm"
                  >
                    <span className="truncate">{pick.word}</span>
                    <span
                      data-swatch
                      className="flex size-3.5 shrink-0 items-center justify-center rounded-full sm:size-5"
                    >
                      <X
                        aria-hidden
                        strokeWidth={3}
                        className="size-2.5 sm:size-3"
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p
            role="status"
            className="text-sm text-muted-foreground empty:hidden"
          >
            {notice}
          </p>
        </div>
        {/* On a phone the buttons share the bar's width; from sm they sit at its end. */}
        <div className="grid auto-cols-fr grid-flow-col gap-2 sm:ml-auto sm:flex sm:shrink-0">
          {picks.length >= maxPicks && (
            <Button look="secondary" onClick={onStartOver}>
              Start over
            </Button>
          )}
          <Button disabled={picks.length === 0} onClick={onCheckIn}>
            Check in
          </Button>
        </div>
      </div>
    </section>
  );
}
