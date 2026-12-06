import { cn } from "@repo/ui/lib/utils";
import type { Feeling, Quadrant } from "../model/feelings";
import { meter } from "../model/feelings";

type MeterProps = {
  picks: readonly Feeling[];
  full: boolean;
  /** The quadrant a phone shows; wider screens show all four. */
  shownOnPhone: Quadrant | null;
  onPress: (feeling: Feeling) => void;
};

export function Meter({ picks, full, shownOnPhone, onPress }: MeterProps) {
  const picked = new Set(picks.map((pick) => pick.id));

  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {meter.map(({ quadrant, label, rows }) => (
        <section
          key={quadrant}
          aria-label={label}
          data-quadrant={quadrant}
          className={cn(
            "flex-col gap-1",
            quadrant === shownOnPhone ? "flex" : "hidden md:flex",
          )}
        >
          {rows.map((row) => (
            <div key={row[0]?.id} className="flex gap-1">
              {row.map((feeling) => {
                const isPicked = picked.has(feeling.id);
                return (
                  <button
                    key={feeling.id}
                    type="button"
                    data-strength={feeling.strength}
                    aria-pressed={isPicked}
                    aria-disabled={full && !isPicked}
                    onClick={() => onPress(feeling)}
                    className="flex h-14 min-w-0 flex-1 basis-0 cursor-pointer items-center justify-center rounded-md px-0.5 text-center text-xs leading-tight font-medium hyphens-auto transition-opacity outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 md:h-12 lg:text-sm"
                  >
                    {feeling.breakable}
                  </button>
                );
              })}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
