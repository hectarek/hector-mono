import type { Feeling, Quadrant } from "../model/feelings";
import { meter } from "../model/feelings";

type QuadrantMapProps = {
  picks: readonly Feeling[];
  shown: Quadrant | null;
  onShow: (quadrant: Quadrant) => void;
};

/** On a phone, the meter's four quadrants as a small map: choose one to see its words. */
export function QuadrantMap({ picks, shown, onShow }: QuadrantMapProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {meter.map(({ quadrant, energy, pleasantness }) => {
        const count = picks.filter((pick) => pick.quadrant === quadrant).length;
        return (
          <button
            key={quadrant}
            type="button"
            data-quadrant={quadrant}
            data-region
            aria-pressed={quadrant === shown}
            onClick={() => onShow(quadrant)}
            className="flex min-h-20 cursor-pointer flex-col items-start justify-center rounded-lg px-3 py-2 text-left text-sm leading-snug outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span className="font-semibold">{energy}</span>
            {pleasantness}
            {count > 0 && (
              <span className="text-xs font-normal">{count} picked</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
