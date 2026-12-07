import { useLayoutEffect, useRef } from "react";
import type { Feeling, Meter as MeterData } from "../model/feelings";
import { printedMeter } from "../model/feelings";
import { EnergyAxis, PleasantnessAxis } from "./axes";

type MeterProps = {
  /** The printed meter, or the fuller one "Need more feelings?" shows. */
  meter: MeterData;
  picks: readonly Feeling[];
  full: boolean;
  onPress: (feeling: Feeling) => void;
};

// A tile's class list. The printed meter's tiles are wide on a desktop, so their text grows
// there; the fuller meter's stay about as narrow as a phone's, so its text stays small.
const tiles = {
  roomy:
    "flex h-14 min-w-19 flex-1 basis-0 cursor-pointer items-center justify-center rounded-tile px-0.5 text-center text-xs leading-tight font-medium hyphens-auto transition-opacity outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 md:h-12 md:min-w-16 lg:text-sm",
  dense:
    "flex h-14 min-w-19 flex-1 basis-0 cursor-pointer items-center justify-center rounded-tile px-0.5 text-center text-xs leading-tight font-medium hyphens-auto transition-opacity outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 md:h-12 md:min-w-16",
} as const;

/** High energy on top, low below, each half unpleasant then pleasant. */
const halvesOf = (meter: MeterData) =>
  (["High energy", "Low energy"] as const).map((energy) => ({
    energy,
    quadrants: meter.filter((quadrant) => quadrant.energy === energy),
  }));

/**
 * The whole meter in one frame, with its axes pinned to the frame's left and bottom edges. A
 * tile never gets narrower than 76px on a phone (then only 9 of the 256 words take two lines)
 * or 64px from md, so the meter has a minimum width, and a narrower screen
 * scrolls the frame both ways, like a map. A meter shorter than its frame, as on a tall screen,
 * sits in the frame's middle (its auto margins); a taller one starts at the top and scrolls. The
 * scroll padding keeps a tile that keyboard focus scrolls to clear of the axes.
 */
export function Meter({ meter, picks, full, onPress }: MeterProps) {
  const picked = new Set(picks.map((pick) => pick.id));
  const frame = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  // Open on the point where the four quadrants meet, centered in the part of the frame the
  // axes leave uncovered, so the mildest words of all four show. The app gives each meter its
  // own key, so switching meters mounts a new frame and it opens centered again.
  useLayoutEffect(() => {
    if (!frame.current || !grid.current) return;
    const { clientWidth, clientHeight, scrollHeight } = frame.current;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = grid.current;
    const energyAxisWidth = offsetLeft;
    const pleasantnessAxisHeight = scrollHeight - offsetTop - offsetHeight;
    frame.current.scrollLeft =
      offsetLeft +
      offsetWidth / 2 -
      (energyAxisWidth + (clientWidth - energyAxisWidth) / 2);
    frame.current.scrollTop =
      offsetTop +
      offsetHeight / 2 -
      (clientHeight - pleasantnessAxisHeight) / 2;
  }, []);

  return (
    <div
      ref={frame}
      className="relative flex min-h-0 flex-1 scroll-pb-7 scroll-pl-7 flex-col overflow-auto overscroll-contain"
    >
      <div className="my-auto flex min-w-min flex-col">
        <div className="flex">
          <EnergyAxis />
          <div ref={grid} className="flex flex-1 flex-col gap-3 p-1">
            {halvesOf(meter).map(({ energy, quadrants }) => (
              <div key={energy} className="flex gap-3">
                {quadrants.map(({ quadrant, label, rows }) => (
                  <section
                    key={quadrant}
                    aria-label={label}
                    data-quadrant={quadrant}
                    className="flex flex-1 basis-0 flex-col gap-1.5"
                  >
                    {rows.map((row) => (
                      <div key={row[0]?.id} className="flex gap-1.5">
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
                              className={
                                tiles[
                                  meter === printedMeter ? "roomy" : "dense"
                                ]
                              }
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
        <div className="sticky bottom-0 z-10 flex h-7 bg-background">
          <div className="sticky left-0 z-10 w-7 shrink-0 bg-background" />
          <PleasantnessAxis />
        </div>
      </div>
    </div>
  );
}
