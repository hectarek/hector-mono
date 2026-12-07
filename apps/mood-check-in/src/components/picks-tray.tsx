import { Button } from "@repo/ui/components/button";
import { X } from "lucide-react";
import type { Feeling } from "../model/feelings";

type PicksTrayProps = {
  picks: readonly Feeling[];
  /** Said when a fourth pick is refused; empty otherwise. */
  notice: string;
  onRemove: (feeling: Feeling) => void;
  onCheckIn: () => void;
};

/** The bar along the bottom: what's picked, and the button that makes the check-in. */
export function PicksTray({
  picks,
  notice,
  onRemove,
  onCheckIn,
}: PicksTrayProps) {
  return (
    <div className="sticky bottom-0 border-t border-border bg-background pb-safe">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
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
        <Button size="lg" disabled={picks.length === 0} onClick={onCheckIn}>
          Check in
        </Button>
      </div>
    </div>
  );
}
