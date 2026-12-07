import { useLayoutEffect, useRef } from "react";
import type { Feeling } from "../model/feelings";
import { meter } from "../model/feelings";

type MeterProps = {
  picks: readonly Feeling[];
  full: boolean;
  onPress: (feeling: Feeling) => void;
};

/** High energy on top, low below, each half unpleasant then pleasant. */
const halves = (["High energy", "Low energy"] as const).map((energy) => ({
  energy,
  quadrants: meter.filter((quadrant) => quadrant.energy === energy),
}));

/**
 * The whole meter in one frame. A tile never gets narrower than 4rem, so the meter has a
 * minimum width, and a narrower screen scrolls the frame both ways, like a map.
 */
export function Meter({ picks, full, onPress }: MeterProps) {
  const picked = new Set(picks.map((pick) => pick.id));
  const frame = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  // Open on the point where the four quadrants meet, so the mildest words of all four show.
  useLayoutEffect(() => {
    if (!frame.current || !grid.current) return;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = grid.current;
    frame.current.scrollLeft =
      offsetLeft + offsetWidth / 2 - frame.current.clientWidth / 2;
    frame.current.scrollTop =
      offsetTop + offsetHeight / 2 - frame.current.clientHeight / 2;
  }, []);

  return (
    <div
      ref={frame}
      className="relative min-h-0 flex-1 overflow-auto overscroll-contain"
    >
      <div ref={grid} className="flex min-w-min flex-col gap-2 p-1">
        {halves.map(({ energy, quadrants }) => (
          <div key={energy} className="flex gap-2">
            {quadrants.map(({ quadrant, label, rows }) => (
              <section
                key={quadrant}
                aria-label={label}
                data-quadrant={quadrant}
                className="flex flex-1 basis-0 flex-col gap-1"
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
                          className="flex h-14 min-w-16 flex-1 basis-0 cursor-pointer items-center justify-center rounded-md px-0.5 text-center text-xs leading-tight font-medium hyphens-auto transition-opacity outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 md:h-12 lg:text-sm"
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
        ))}
      </div>
    </div>
  );
}
