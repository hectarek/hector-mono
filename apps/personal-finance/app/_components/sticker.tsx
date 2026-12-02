import type { ReactNode } from "react";
import type { StickerName } from "@/src/content/look";

// The design system's stickers, drawn inline so a jar can show any fill level and every colour
// comes from the theme. Each is flat art with no outlines; its 7px cream edge is the same shapes
// again, stroked 14px with a stroke that doesn't scale, so the edge is 7px at any size. The
// theme adds the ink drop and the tilt (data-sticker). Stickers sit only on a field of colour,
// at least 48px wide, and never carry an amount alone: the words beside one say what it is.

type Shape =
  | { kind: "rect"; x: number; y: number; w: number; h: number; r: number }
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "path"; d: string };

type Part = Shape & {
  fill: Ink | "none";
  // Detail inside the sticker's outline, left out of the cream edge.
  inner?: boolean;
  opacity?: number;
  stroke?: { ink: Ink; width: number };
};

type Ink =
  | "cream"
  | "ink"
  | "green"
  | "green-deep"
  | "green-light"
  | "gold"
  | "gold-deep"
  | "gold-light"
  | "kraft"
  | "sage-light"
  | "mint";

type Art = { width: number; height: number; parts: readonly Part[] };

const color = (ink: Ink) => `var(--pf-${ink})`;

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Ink,
  more: Partial<Part> = {},
): Part => ({ kind: "rect", x, y, w, h, r, fill, ...more }) as Part;

const line = (d: string, ink: Ink, width: number): Part => ({
  kind: "path",
  d,
  fill: "none",
  inner: true,
  stroke: { ink, width },
});

// A jar's body is a 92 by 92 square with 30-unit corners at (14, 30). The liquid is the part of
// that shape below a level, worked out as a path so no clipPath id is needed: Next keeps visited
// pages mounted, so an id in an SVG would repeat in the document.
const JAR = { x: 14, y: 30, size: 92, r: 30 };

function liquid(level: number): string {
  const { x, y, size, r } = JAR;
  const right = x + size;
  const bottom = y + size;
  const top = Math.min(Math.max(level, y), bottom);
  const inset = (dy: number) => r - Math.sqrt(Math.max(r * r - dy * dy, 0));
  const base = `A${r},${r} 0 0 1 ${right - r},${bottom} H${x + r} A${r},${r} 0 0 1`;
  if (top > bottom - r) {
    const dx = inset(top - (bottom - r));
    return `M${x + dx},${top} H${right - dx} ${base} ${x + dx},${top} Z`;
  }
  const sides = `V${bottom - r} ${base} ${x},${bottom - r}`;
  if (top >= y + r) return `M${x},${top} H${right} ${sides} V${top} Z`;
  const dx = inset(y + r - top);
  return `M${x + dx},${top} H${right - dx} A${r},${r} 0 0 1 ${right},${y + r} ${sides} V${y + r} A${r},${r} 0 0 1 ${x + dx},${top} Z`;
}

function jar(full: number): Art {
  const level = JAR.y + JAR.size * (1 - full);
  return {
    width: 120,
    height: 124,
    parts: [
      rect(34, 4, 52, 18, 9, "green-deep"),
      rect(40, 18, 40, 16, 0, "mint"),
      rect(JAR.x, JAR.y, JAR.size, JAR.size, JAR.r, "mint"),
      { kind: "path", d: liquid(level), fill: "green-light", inner: true },
      { kind: "path", d: liquid(level + 7), fill: "green", inner: true },
      rect(27, 48, 9, 34, 4.5, "cream", { inner: true, opacity: 0.8 }),
    ],
  };
}

const coin = (y: number): Part[] => [
  { kind: "ellipse", cx: 60, cy: y + 9, rx: 44, ry: 13, fill: "gold-deep" },
  rect(16, y, 88, 9, 0, "gold-deep"),
  { kind: "ellipse", cx: 60, cy: y, rx: 44, ry: 13, fill: "gold" },
  {
    kind: "ellipse",
    cx: 60,
    cy: y,
    rx: 29,
    ry: 7.5,
    fill: "gold-light",
    inner: true,
  },
];

const ART: Record<Exclude<StickerName, "jar">, Art> = {
  coins: { width: 120, height: 110, parts: [88, 66, 44].flatMap(coin) },
  house: {
    width: 130,
    height: 116,
    parts: [
      rect(90, 14, 16, 36, 4, "ink"),
      rect(20, 54, 90, 58, 8, "kraft"),
      {
        kind: "path",
        d: "M58,10 Q65,4 72,10 L122,50 Q130,60 118,61 H12 Q0,60 8,50 Z",
        fill: "ink",
      },
      {
        kind: "path",
        d: "M54,112 V88 a11,11 0 0 1 22,0 V112 Z",
        fill: "gold",
        inner: true,
      },
      rect(28, 72, 17, 17, 4, "cream", { inner: true }),
      rect(85, 72, 17, 17, 4, "cream", { inner: true }),
    ],
  },
  bars: {
    width: 120,
    height: 112,
    parts: [
      rect(14, 62, 26, 46, 9, "sage-light"),
      rect(47, 38, 26, 70, 9, "green"),
      rect(80, 10, 26, 98, 9, "gold"),
      rect(6, 100, 108, 10, 5, "kraft"),
      rect(86, 20, 6, 26, 3, "cream", { inner: true, opacity: 0.55 }),
    ],
  },
  card: {
    width: 130,
    height: 100,
    parts: [
      rect(8, 14, 114, 74, 14, "ink"),
      rect(8, 32, 114, 16, 0, "gold", { inner: true }),
      rect(22, 62, 34, 12, 6, "kraft", { inner: true }),
      rect(64, 62, 18, 12, 6, "sage-light", { inner: true }),
    ],
  },
  banknote: {
    width: 130,
    height: 84,
    parts: [
      rect(6, 8, 118, 68, 12, "green"),
      rect(16, 18, 98, 48, 7, "green-light", { inner: true }),
      { kind: "circle", cx: 65, cy: 42, r: 16, fill: "kraft", inner: true },
      { kind: "circle", cx: 27, cy: 42, r: 5, fill: "kraft", inner: true },
      { kind: "circle", cx: 103, cy: 42, r: 5, fill: "kraft", inner: true },
      line(
        "M71,36 C71,31 59,31 59,37 C59,43 71,41 71,47 C71,53 59,53 59,48",
        "green-deep",
        3.5,
      ),
      line("M65,29 V55", "green-deep", 3),
    ],
  },
  key: {
    width: 124,
    height: 70,
    parts: [
      { kind: "circle", cx: 30, cy: 35, r: 26, fill: "gold" },
      rect(50, 28, 68, 14, 7, "gold"),
      rect(86, 38, 11, 18, 4, "gold"),
      rect(103, 38, 11, 13, 4, "gold"),
      { kind: "circle", cx: 30, cy: 35, r: 10, fill: "cream", inner: true },
      rect(14, 22, 6, 15, 3, "cream", { inner: true, opacity: 0.6 }),
    ],
  },
  "tax-form": {
    width: 96,
    height: 116,
    parts: [
      rect(8, 6, 80, 104, 10, "kraft"),
      {
        kind: "path",
        d: "M8,30 V16 a10,10 0 0 1 10,-10 H78 a10,10 0 0 1 10,10 V30 Z",
        fill: "green",
        inner: true,
      },
      rect(20, 44, 56, 7, 3.5, "ink", { inner: true }),
      rect(20, 59, 40, 7, 3.5, "ink", { inner: true }),
      rect(20, 74, 30, 7, 3.5, "ink", { inner: true }),
      { kind: "circle", cx: 66, cy: 88, r: 14, fill: "gold", inner: true },
      { kind: "circle", cx: 61, cy: 84, r: 2.8, fill: "ink", inner: true },
      { kind: "circle", cx: 71, cy: 92, r: 2.8, fill: "ink", inner: true },
      line("M72,82 L60,94", "ink", 2.6),
    ],
  },
  "price-tag": {
    width: 120,
    height: 84,
    parts: [
      {
        kind: "path",
        d: "M38,4 H104 a14,14 0 0 1 14,14 V66 a14,14 0 0 1 -14,14 H38 Q35,80 32,77 L5,46 Q2,42 5,38 L32,7 Q35,4 38,4 Z",
        fill: "gold",
      },
      { kind: "circle", cx: 32, cy: 42, r: 7, fill: "cream", inner: true },
      {
        kind: "circle",
        cx: 66,
        cy: 30,
        r: 7,
        fill: "none",
        inner: true,
        stroke: { ink: "ink", width: 5 },
      },
      {
        kind: "circle",
        cx: 92,
        cy: 54,
        r: 7,
        fill: "none",
        inner: true,
        stroke: { ink: "ink", width: 5 },
      },
      line("M94,26 L64,58", "ink", 6),
    ],
  },
  flag: {
    width: 100,
    height: 112,
    parts: [
      rect(18, 6, 10, 100, 5, "kraft"),
      {
        kind: "path",
        d: "M28,11 H90 Q95,11 92.5,15.5 L79.5,35 L92.5,54.5 Q95,59 90,59 H28 Z",
        fill: "gold",
      },
      { kind: "ellipse", cx: 23, cy: 104, rx: 20, ry: 7, fill: "kraft" },
    ],
  },
  calculator: {
    width: 92,
    height: 116,
    parts: [
      rect(8, 6, 76, 104, 14, "ink"),
      rect(18, 16, 56, 24, 6, "mint", { inner: true }),
      ...[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) =>
          rect(
            18 + col * 20,
            50 + row * 19,
            16,
            13,
            4,
            row === 2 && col === 2 ? "gold" : "kraft",
            { inner: true },
          ),
        ),
      ),
    ],
  },
  car: {
    width: 130,
    height: 86,
    parts: [
      {
        kind: "path",
        d: "M30,36 L44,14 Q47,10 52,10 H84 Q89,10 92,14 L106,36 Z",
        fill: "gold",
      },
      rect(6, 32, 118, 34, 13, "gold"),
      {
        kind: "path",
        d: "M40,34 L50,18 H64 V34 Z",
        fill: "cream",
        inner: true,
      },
      {
        kind: "path",
        d: "M70,34 V18 H84 L96,34 Z",
        fill: "cream",
        inner: true,
      },
      rect(108, 42, 12, 8, 4, "cream", { inner: true }),
      { kind: "circle", cx: 36, cy: 68, r: 14, fill: "ink" },
      { kind: "circle", cx: 94, cy: 68, r: 14, fill: "ink" },
      { kind: "circle", cx: 36, cy: 68, r: 5, fill: "kraft", inner: true },
      { kind: "circle", cx: 94, cy: 68, r: 5, fill: "kraft", inner: true },
    ],
  },
  "money-bag": {
    width: 104,
    height: 116,
    parts: [
      {
        kind: "path",
        d: "M30,6 Q52,18 74,6 L64,28 H40 Z",
        fill: "gold",
      },
      {
        kind: "path",
        d: "M52,28 C90,28 100,74 94,94 Q90,112 72,112 H32 Q14,112 10,94 C4,74 14,28 52,28 Z",
        fill: "gold",
      },
      rect(36, 24, 32, 10, 5, "gold-deep"),
      line(
        "M60,62 C60,55 44,55 44,63 C44,71 60,69 60,78 C60,86 44,86 44,79",
        "green-deep",
        5,
      ),
      line("M52,50 V92", "green-deep", 4),
      rect(22, 60, 8, 26, 4, "cream", { inner: true, opacity: 0.6 }),
    ],
  },
  umbrella: {
    width: 120,
    height: 112,
    parts: [
      { kind: "ellipse", cx: 60, cy: 102, rx: 50, ry: 9, fill: "kraft" },
      rect(57, 36, 7, 66, 3.5, "ink"),
      {
        kind: "path",
        d: "M8,50 Q60,-14 112,50 Q99,42 86,50 Q73,42 60,50 Q47,42 34,50 Q21,42 8,50 Z",
        fill: "gold",
      },
      {
        kind: "path",
        d: "M60,10 Q48,26 47,46 Q53,42 60,48 Q67,42 73,46 Q72,26 60,10 Z",
        fill: "green",
        inner: true,
      },
    ],
  },
  "grad-cap": {
    width: 124,
    height: 92,
    parts: [
      {
        kind: "path",
        d: "M30,40 V64 Q62,84 94,64 V40 Z",
        fill: "green-deep",
      },
      {
        kind: "path",
        d: "M62,6 L118,30 L62,54 L6,30 Z",
        fill: "ink",
      },
      line("M62,30 L102,40 V66", "gold", 4),
      { kind: "circle", cx: 102, cy: 70, r: 6, fill: "gold" },
    ],
  },
  no: {
    width: 80,
    height: 80,
    parts: [
      { kind: "circle", cx: 40, cy: 40, r: 36, fill: "ink" },
      line("M26,26 L54,54 M54,26 L26,54", "cream", 9),
    ],
  },
  yes: {
    width: 80,
    height: 80,
    parts: [
      { kind: "circle", cx: 40, cy: 40, r: 36, fill: "green" },
      line("M22,42 L35,55 L59,27", "cream", 9),
    ],
  },
};

// Room around the art for the edge, in the art's own units.
const PAD = 20;

function draw(part: Part, key: number, edge: boolean): ReactNode {
  const paint = edge
    ? {
        fill: color("cream"),
        stroke: color("cream"),
        strokeWidth: 14 + (part.stroke?.width ?? 0),
        strokeLinejoin: "round" as const,
        vectorEffect: "non-scaling-stroke" as const,
      }
    : {
        fill: part.fill === "none" ? "none" : color(part.fill),
        opacity: part.opacity,
        stroke: part.stroke && color(part.stroke.ink),
        strokeWidth: part.stroke?.width,
        strokeLinecap: part.stroke && ("round" as const),
      };
  switch (part.kind) {
    case "rect":
      return (
        <rect
          key={key}
          x={part.x}
          y={part.y}
          width={part.w}
          height={part.h}
          rx={part.r}
          {...paint}
        />
      );
    case "circle":
      return (
        <circle key={key} cx={part.cx} cy={part.cy} r={part.r} {...paint} />
      );
    case "ellipse":
      return (
        <ellipse
          key={key}
          cx={part.cx}
          cy={part.cy}
          rx={part.rx}
          ry={part.ry}
          {...paint}
        />
      );
    case "path":
      return <path key={key} d={part.d} {...paint} />;
  }
}

// One sticker, `width` px wide (the art's width, not counting the edge), leaning left or right.
// A jar takes how full it is, from 0 to 1.
export function Sticker({
  name,
  width,
  lean,
  full = 0.6,
}: {
  name: StickerName;
  width: number;
  lean: "left" | "right";
  full?: number;
}) {
  const art = name === "jar" ? jar(full) : ART[name];
  const scale = width / art.width;
  const box = (size: number) => Math.round((size + 2 * PAD) * scale);
  return (
    <span data-sticker={lean} className="inline-block shrink-0 leading-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`${-PAD} ${-PAD} ${art.width + 2 * PAD} ${art.height + 2 * PAD}`}
        width={box(art.width)}
        height={box(art.height)}
        aria-hidden="true"
        focusable="false"
        className="block overflow-visible"
      >
        {art.parts.map((part, i) => (part.inner ? null : draw(part, i, true)))}
        {art.parts.map((part, i) => draw(part, i, false))}
      </svg>
    </span>
  );
}

// How wide each sticker is drawn on a tile, so stickers of different shapes look the same size
// in the tile's 104px corner.
const ON_TILE: Record<StickerName, number> = {
  jar: 56,
  coins: 60,
  house: 68,
  bars: 62,
  card: 72,
  banknote: 72,
  key: 74,
  "tax-form": 50,
  "price-tag": 68,
  flag: 58,
  calculator: 48,
  car: 76,
  "money-bag": 58,
  umbrella: 66,
  "grad-cap": 74,
  no: 50,
  yes: 50,
};

export function TileSticker({
  name,
  lean,
}: {
  name: StickerName;
  lean: "left" | "right";
}) {
  return <Sticker name={name} width={ON_TILE[name]} lean={lean} />;
}
