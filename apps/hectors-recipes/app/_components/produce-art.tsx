"use client";

import { cn } from "@repo/ui/lib/utils";
import { type ReactNode, useId } from "react";
import type { Produce } from "@/src/entities/produce";

// The produce drawings (docs/ux-plan.md D118, Hector's picks of 2026-12-07): each a true
// outline, at most one shaded side and one highlight, and plain leaves. Theme colours only:
// the produce in chart-1..5 and the produce-* colours, the same in light and dark; dark
// leaves in `primary` and light ones in `chart-4`, so leaves stay visible in dark mode. A
// client component only for `useId`, which gives each drawing's clip its own id.

// The shaded side: everything outside a lit circle, over the body.
function Body({
  d,
  fill,
  lit: [cx, cy, r],
}: {
  d: string;
  fill: string;
  lit: [number, number, number];
}) {
  const id = `produce${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} className={fill} />
      <path
        clipPath={`url(#${id})`}
        fillRule="evenodd"
        d={`M0 0H96V96H0Z M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`}
        className="fill-chart-foreground/15"
      />
    </>
  );
}

// A leaf from its stem end, pointing right; `wide` is basil's broad, cupped one.
function Leaf({
  x,
  y,
  angle,
  size,
  dark = false,
  vein = false,
  wide = false,
}: {
  x: number;
  y: number;
  angle: number;
  size: number;
  dark?: boolean;
  vein?: boolean;
  wide?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path
        d={
          wide
            ? "M0 0C5-15 25-16 35 0C25 15 5 14 0 0Z"
            : "M0 0C6-10 21-11 30 0C21 10 6 9 0 0Z"
        }
        className={dark ? "fill-primary" : "fill-chart-4"}
      />
      {vein && (
        <path
          d={wide ? "M3 0H27" : "M3 0H22"}
          fill="none"
          strokeWidth={1.6}
          strokeLinecap="round"
          className={cn(
            "opacity-75",
            dark ? "stroke-chart-4" : "stroke-primary",
          )}
        />
      )}
    </g>
  );
}

function Line({
  d,
  width,
  className,
}: {
  d: string;
  width: number;
  className: string;
}) {
  return (
    <path
      d={d}
      fill="none"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    />
  );
}

const stem = (d: string, width = 4) => (
  <Line d={d} width={width} className="stroke-primary" />
);
const shine = (d: string, width = 4) => (
  <Line d={d} width={width} className="stroke-produce-cream/60" />
);
const mark = (d: string, width = 2.4) => (
  <Line d={d} width={width} className="stroke-chart-foreground/15" />
);
const roots = (d: string) => (
  <Line d={d} width={2} className="stroke-produce-tan" />
);

function Sepals({ x, y, angles }: { x: number; y: number; angles: number[] }) {
  return angles.map((angle) => (
    <path
      key={angle}
      transform={`translate(${x} ${y}) rotate(${angle}) scale(1.15)`}
      d="M0 0C4-5 12-5 17 0C12 4 4 4 0 0Z"
      className="fill-primary"
    />
  ));
}

const DRAWINGS: Record<Produce, () => ReactNode> = {
  tomato: () => (
    <>
      <Body
        d="M48 31C63 24 85 35 85 57C85 77 68 88 48 88C28 88 11 77 11 57C11 35 33 24 48 31Z"
        fill="fill-chart-1"
        lit={[40, 52, 40]}
      />
      {shine("M22 54C23 45 28 39 35 36")}
      <Sepals x={48} y={32} angles={[188, 138, 90, 42, -8]} />
      {stem("M48 32C48 26 49 22 52 18", 4.5)}
    </>
  ),
  // A long cone with a rounded shoulder and three plain leaves.
  carrot: () => (
    <g transform="rotate(34 48 52)">
      <Leaf x={45} y={27} angle={-125} size={0.85} />
      <Leaf x={51} y={27} angle={-55} size={0.85} />
      <Leaf x={48} y={28} angle={-90} size={1.05} dark />
      <Body
        d="M36 29C40 23 56 23 60 29C61 45 54 74 50 90C49.3 92.5 46.7 92.5 46 90C42 74 35 45 36 29Z"
        fill="fill-chart-2"
        lit={[38, 50, 30]}
      />
      {mark("M39 42h8", 2.2)}
      {mark("M50 58h6", 2.2)}
    </g>
  ),
  // An oval with a pointed tip at one end, and the leaf at the stem end.
  lemon: () => (
    <g transform="rotate(-18 48 56)">
      {stem("M18 55C16 53 15 51 14 49", 3.5)}
      <Leaf x={14} y={50} angle={-78} size={0.92} dark vein />
      <Body
        d="M14 57C14 53 17 51 21 50C28 36 50 30 66 38C73 41 78 47 81 52C85 53 89 56 89 58C89 60 85 62 81 63C77 76 56 83 40 79C31 77 24 71 21 65C17 64 14 61 14 57Z"
        fill="fill-chart-3"
        lit={[42, 50, 34]}
      />
      {shine("M28 51C33 44 41 41 50 41")}
    </g>
  ),
  // Broad, cupped leaves in opposite pairs, largest at the bottom.
  basil: () => (
    <>
      {stem("M48 90V40", 3.5)}
      <Leaf x={48} y={74} angle={200} size={0.98} dark vein wide />
      <Leaf x={48} y={74} angle={-20} size={0.98} vein wide />
      <Leaf x={48} y={56} angle={205} size={0.8} vein wide />
      <Leaf x={48} y={56} angle={-25} size={0.8} dark vein wide />
      <Leaf x={48} y={41} angle={228} size={0.55} dark wide />
      <Leaf x={48} y={41} angle={-48} size={0.55} wide />
    </>
  ),
  plum: () => (
    <>
      <Body
        d="M48 29C61 22 81 33 81 55C81 75 66 87 48 87C30 87 15 75 15 55C15 33 35 22 48 29Z"
        fill="fill-chart-5"
        lit={[40, 50, 38]}
      />
      {mark("M48 30C56 46 56 68 50 86", 2.6)}
      {shine("M25 52C26 44 30 39 36 36")}
      {stem("M48 30C47 24 46 20 43 15")}
      <Leaf x={46} y={21} angle={-24} size={0.8} />
    </>
  ),
  // A slim pod that curves to a point, under a small cap and a hooked stem.
  chili: () => (
    <>
      <Body
        d="M27 33C31 25 44 24 48 32C52 46 60 64 84 82C85 84 83 87 80 86C54 82 36 66 29 47C27 42 25 37 27 33Z"
        fill="fill-chart-1"
        lit={[34, 44, 30]}
      />
      {shine("M33 40C36 52 44 63 55 71", 3)}
      <path
        d="M23 33C26 23 46 22 51 31C44 37 31 38 23 33Z"
        className="fill-primary"
      />
      {stem("M37 26C37 20 34 15 28 13", 4.5)}
    </>
  ),
  // A squat bulb of cloves drawn up to a papery neck.
  garlic: () => (
    <>
      <Body
        d="M48 14C47 26 40 33 30 41C14 53 16 78 34 85C39 87 44 86 48 84C52 86 57 87 62 85C80 78 82 53 66 41C56 33 49 26 48 14Z"
        fill="fill-produce-cream"
        lit={[40, 54, 30]}
      />
      {roots("M48 30C40 48 40 68 45 84")}
      {roots("M48 30C56 48 56 68 51 84")}
      {roots("M43 86q-1 4-3 5M48 86v6M53 86q1 4 3 5")}
    </>
  ),
  avocado: () => (
    <>
      <path
        d="M48 12C58 12 65 22 67 35C69 48 80 54 80 69C80 83 65 91 48 91C31 91 16 83 16 69C16 54 27 48 29 35C31 22 38 12 48 12Z"
        className="fill-primary"
      />
      <path
        d="M48 19C55 19 60 27 61.5 37C63.5 50 73 55 73 68.5C73 79 61 85 48 85C35 85 23 79 23 68.5C23 55 32.5 50 34.5 37C36 27 41 19 48 19Z"
        className="fill-produce-avocado"
      />
      <circle cx="48" cy="66" r="13" className="fill-produce-pit" />
      {shine("M41 62C42 58 45 56 49 56", 3)}
    </>
  ),
  // A narrow neck under a pointed green cap, swelling to a heavy rounded end.
  eggplant: () => (
    <g transform="rotate(32 48 52)">
      <Body
        d="M40 30C40 25 56 25 56 30C57 42 68 52 70 67C72 81 61 92 48 92C35 92 24 81 26 67C28 52 39 42 40 30Z"
        fill="fill-produce-aubergine"
        lit={[38, 60, 28]}
      />
      {shine("M33 64C33 72 36 79 41 84", 3.5)}
      <path
        d="M37 31C37 21 59 21 59 31L62 42L54 36L48 46L42 36L34 42Z"
        strokeWidth={2}
        strokeLinejoin="round"
        className="fill-primary stroke-primary"
      />
      {stem("M48 24C48 18 50 13 55 10", 6)}
    </g>
  ),
  // A button mushroom: a tan dome over a short thick stem, the gills' edge showing.
  mushroom: () => (
    <>
      <path
        d="M37 56C37 66 34 76 36 83C37.5 88 58.5 88 60 83C62 76 59 66 59 56Z"
        className="fill-produce-cream"
      />
      {roots("M52 60C53 68 54 76 53 84")}
      <Body
        d="M12 52C12 32 28 18 48 18C68 18 84 32 84 52C84 56 80 58 76 58H20C16 58 12 56 12 52Z"
        fill="fill-produce-tan"
        lit={[40, 36, 38]}
      />
      {mark("M22 58H74", 3)}
      {shine("M24 44C26 36 32 30 40 27")}
    </>
  ),
  broccoli: () => (
    <>
      <path
        d="M40 54C43 66 39 78 39 85C39 88 41 90 44 90H52C55 90 57 88 57 85C57 78 53 66 56 54Z"
        className="fill-produce-avocado"
      />
      <Line
        d="M57 66C61 62 64 60 68 58"
        width={6}
        className="stroke-produce-avocado"
      />
      <g className="fill-primary">
        <circle cx="29" cy="46" r="15" />
        <circle cx="68" cy="47" r="15" />
        <circle cx="48" cy="53" r="13" />
      </g>
      <g className="fill-chart-4">
        <circle cx="33" cy="38" r="14" />
        <circle cx="51" cy="28" r="15" />
        <circle cx="66" cy="40" r="13" />
        <circle cx="46" cy="46" r="12" />
      </g>
    </>
  ),
  // A round, slightly flat bulb with a dry pointed neck and a tuft of roots.
  onion: () => (
    <>
      <path
        d="M44 26C45 20 46 15 48 10C50 15 51 20 52 26Z"
        strokeWidth={2}
        strokeLinejoin="round"
        className="fill-produce-tan stroke-produce-tan"
      />
      <Body
        d="M48 23C53 31 64 34 74 43C88 56 80 86 48 86C16 86 8 56 22 43C32 34 43 31 48 23Z"
        fill="fill-chart-5"
        lit={[38, 54, 34]}
      />
      {mark("M48 27C36 44 34 68 43 85", 2.2)}
      {mark("M48 27C60 44 62 68 53 85", 2.2)}
      {shine("M23 62C23 55 26 50 31 46", 3.5)}
      {roots("M43 87q-1 3-3 4M48 87v5M53 87q1 3 3 4")}
    </>
  ),
  // Blocky, with two shoulders either side of a sunken stem and bumps underneath.
  pepper: () => (
    <>
      <Body
        d="M48 35C43 27 29 26 23 35C15 46 17 63 22 75C26 85 34 90 41 87C44 85.5 46 86.5 48 88C50 86.5 52 85.5 55 87C62 90 70 85 74 75C79 63 81 46 73 35C67 26 53 27 48 35Z"
        fill="fill-chart-3"
        lit={[38, 54, 34]}
      />
      {mark("M39 37C34 52 35 70 41 86")}
      {mark("M57 37C62 52 61 70 55 86")}
      {shine("M24 58C24 50 26 44 30 40", 3.5)}
      <path
        d="M40 34C42 29 54 29 56 34C52 38 44 38 40 34Z"
        className="fill-primary"
      />
      {stem("M48 33C48 26 50 20 56 17", 6)}
    </>
  ),
};

export function ProduceArt({
  produce,
  className,
}: {
  produce: Produce;
  className?: string;
}) {
  const Drawing = DRAWINGS[produce];
  return (
    <svg viewBox="0 0 96 96" aria-hidden className={className}>
      <Drawing />
    </svg>
  );
}

// Three drawings, leaning in, for an empty screen (D118).
export function ProduceRow({
  row = ["tomato", "basil", "lemon"],
}: {
  row?: [Produce, Produce, Produce];
}) {
  const [left, middle, right] = row;
  return (
    <div aria-hidden className="flex items-end">
      <ProduceArt produce={left} className="size-11 -rotate-8" />
      <ProduceArt produce={middle} className="-mx-1 size-13" />
      <ProduceArt produce={right} className="size-11 rotate-8" />
    </div>
  );
}
