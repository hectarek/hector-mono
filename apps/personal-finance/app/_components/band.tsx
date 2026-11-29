import type { ReactNode } from "react";
import type { Look } from "@/src/content/look";

// Where a mark sits, from a page's name, so the same page always gets the same confetti and
// the build stays reproducible. Marks keep to the band's left and right edges, behind the words.
function marks(seed: string) {
  let state = [...seed].reduce(
    (hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0,
    7,
  );
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return Array.from({ length: 9 }, (_, index) => ({
    index,
    x: next() < 0.5 ? 1.5 + next() * 3.5 : 95 + next() * 3.5,
    y: 6 + next() * 84,
    turn: [0, 20, 45][Math.floor(next() * 3)] ?? 0,
  }));
}

function Confetti({ seed }: { seed: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-0 size-full"
    >
      {marks(seed).map(({ index, x, y, turn }) => {
        const at = { x: `${x.toFixed(1)}%`, y: `${y.toFixed(1)}%` };
        if (index % 3 === 0) {
          return (
            <circle key={index} data-mark="tone" cx={at.x} cy={at.y} r={5} />
          );
        }
        return (
          <svg key={index} {...at} overflow="visible" aria-hidden="true">
            {index % 3 === 1 ? (
              <g data-mark="tone" transform={`rotate(${turn})`}>
                <rect x={-8} y={-2.5} width={16} height={5} rx={2.5} />
                <rect x={-2.5} y={-8} width={5} height={16} rx={2.5} />
              </g>
            ) : (
              <path
                data-mark="shine"
                d="M0,-10 Q1.6,-1.6 10,0 Q1.6,1.6 0,10 Q-1.6,1.6 -10,0 Q-1.6,-1.6 0,-10 Z"
              />
            )}
          </svg>
        );
      })}
    </svg>
  );
}

// The block of colour that opens every page (the design system's Band): the page's field, a
// little confetti, its title and words, and its art, ending in a wave into the cream page below.
// The art may hang over the wave.
export function Band({
  look,
  seed,
  top,
  art,
  children,
}: {
  look: Look;
  // The page's name or slug: where the confetti falls.
  seed: string;
  // A full-width row above the title, such as a step's Back link and its place in the walk.
  top?: ReactNode;
  // Stickers, labels or both, at the band's bottom right.
  art?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      data-field={look.field}
      className="relative overflow-hidden px-6 pt-5 pb-10"
    >
      <Confetti seed={seed} />
      {top && <div className="relative z-10 mb-2">{top}</div>}
      <div className="relative z-10 flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-3 pb-2">{children}</div>
        {art && <div className="-mr-3 -mb-7 shrink-0">{art}</div>}
      </div>
      <svg
        viewBox="0 0 390 26"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
        className="absolute inset-x-0 -bottom-px h-6.5 w-full fill-card"
      >
        <path d="M0,26 V12 C50,-4 110,26 190,12 S320,-2 390,12 V26 Z" />
      </svg>
    </div>
  );
}
