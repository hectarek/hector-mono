import { describe, expect, it } from "bun:test";
import type { Meter } from "../../src/model/feelings";
import { fullMeter, meterFor, printedMeter } from "../../src/model/feelings";

const meter = printedMeter;
const [red, yellow, blue, green] = meter;
const rowCount = (q: typeof red) => q?.rows.length ?? 0;
const columnCount = (q: typeof red) => q?.rows[0]?.length ?? 0;
const all = meter.flatMap((quadrant) => quadrant.rows.flat());

describe("the meter", () => {
  it("is the four quadrants in reading order", () => {
    expect(meter.map((quadrant) => quadrant.quadrant)).toEqual([
      "red",
      "yellow",
      "blue",
      "green",
    ]);
  });

  it("starts with the printed chart's 100 feelings", () => {
    expect(all).toHaveLength(100);
  });

  it("keeps the break marks out of words and ids, and only in the tile's text", () => {
    for (const feeling of all) {
      expect(feeling.word).not.toMatch(/[·\u00ad]/);
      expect(feeling.id).toMatch(/^[a-z-]+$/);
      expect(feeling.breakable.replaceAll("\u00ad", "")).toBe(feeling.word);
    }
    const disappointed = all.find((feeling) => feeling.id === "disappointed");
    expect(disappointed?.breakable).toBe("Dis\u00adap\u00adpoint\u00aded");
  });

  it("has every feeling once, by word and by id", () => {
    expect(new Set(all.map((feeling) => feeling.word)).size).toBe(all.length);
    expect(new Set(all.map((feeling) => feeling.id)).size).toBe(all.length);
  });

  // A word added on its own would push a row or column out of line: add whole rows or columns.
  it("keeps every quadrant a full rectangle", () => {
    for (const quadrant of meter) {
      for (const row of quadrant.rows) {
        expect({ quadrant: quadrant.quadrant, length: row.length }).toEqual({
          quadrant: quadrant.quadrant,
          length: columnCount(quadrant),
        });
      }
    }
  });

  it("lines quadrants up with their neighbours", () => {
    expect(rowCount(red)).toBe(rowCount(yellow));
    expect(rowCount(blue)).toBe(rowCount(green));
    expect(columnCount(red)).toBe(columnCount(blue));
    expect(columnCount(yellow)).toBe(columnCount(green));
  });
});

describe("strength", () => {
  const strengthOf = (word: string) =>
    all.find((feeling) => feeling.word === word)?.strength;

  it("is 5 in the meter's four corners", () => {
    for (const word of ["Enraged", "Ecstatic", "Despair", "Serene"]) {
      expect({ word, strength: strengthOf(word) }).toEqual({
        word,
        strength: 5,
      });
    }
  });

  it("is 1 at the four words around the center", () => {
    for (const word of ["Peeved", "Pleasant", "Apathetic", "At ease"]) {
      expect({ word, strength: strengthOf(word) }).toEqual({
        word,
        strength: 1,
      });
    }
  });

  it("rises in rings away from the center", () => {
    // In red, one step up from Peeved or one step left of it are both a ring further out.
    expect(strengthOf("Annoyed")).toBe(2);
    expect(strengthOf("Uneasy")).toBe(2);
    expect(strengthOf("Irritated")).toBe(2);
    expect(strengthOf("Angry")).toBe(3);
  });
});

describe("the fuller meter", () => {
  const feelingsOf = (m: Meter) =>
    m.flatMap((quadrant) => quadrant.rows.flat());
  const full = feelingsOf(fullMeter);

  it("is four quadrants of 8 x 8 in reading order", () => {
    expect(fullMeter.map((quadrant) => quadrant.quadrant)).toEqual([
      "red",
      "yellow",
      "blue",
      "green",
    ]);
    for (const quadrant of fullMeter) {
      expect(quadrant.rows).toHaveLength(8);
      for (const row of quadrant.rows) expect(row).toHaveLength(8);
    }
  });

  it("has every feeling once, its break marks only in the tile's text", () => {
    expect(new Set(full.map((feeling) => feeling.id)).size).toBe(256);
    for (const feeling of full) {
      expect(feeling.word).not.toMatch(/[·\u00ad]/);
      expect(feeling.breakable.replaceAll("\u00ad", "")).toBe(feeling.word);
    }
  });

  it("keeps every printed feeling, in its printed quadrant", () => {
    const quadrantOf = new Map(full.map((f) => [f.id, f.quadrant]));
    for (const feeling of all) {
      expect({ id: feeling.id, quadrant: quadrantOf.get(feeling.id) }).toEqual({
        id: feeling.id,
        quadrant: feeling.quadrant,
      });
    }
  });

  // The placement rules the word-placement experiment froze (docs/feeling-words-plan.md, D1)
  it("keeps every printed feeling where its printed cell scales to, in the printed order", () => {
    for (const quadrant of fullMeter) {
      const printed = printedMeter.find(
        (q) => q.quadrant === quadrant.quadrant,
      );
      const cellOf = new Map(
        quadrant.rows.flatMap((row, r) =>
          row.map((feeling, c) => [feeling.id, { r, c }] as const),
        ),
      );
      const placed = (printed?.rows ?? []).flatMap((row, r) =>
        row.map((feeling, c) => ({
          id: feeling.id,
          r,
          c,
          at: cellOf.get(feeling.id),
        })),
      );
      for (const { id, r, c, at } of placed) {
        // The printed cell's center, on the 8 x 8, lies in the cell or on its edge
        const off = Math.max(
          Math.abs((at?.c ?? 99) + 0.5 - ((c + 0.5) / 5) * 8),
          Math.abs((at?.r ?? 99) + 0.5 - ((r + 0.5) / 5) * 8),
        );
        expect({ id, inPlace: off <= 0.5 + 1e-9 }).toEqual({
          id,
          inPlace: true,
        });
      }
      for (const a of placed) {
        for (const b of placed) {
          if (a.c < b.c) expect(a.at?.c).toBeLessThan(b.at?.c ?? -1);
          if (a.r < b.r) expect(a.at?.r).toBeLessThan(b.at?.r ?? -1);
        }
      }
    }
  });

  it("leaves out the words rated at the meter's center", () => {
    const words = new Set(full.map((feeling) => feeling.word));
    for (const word of ["Fine", "Okay", "Alright", "Normal"]) {
      expect(words.has(word)).toBe(false);
    }
  });

  it("is strength 5 in its four corners", () => {
    for (const quadrant of fullMeter) {
      const corner =
        quadrant.quadrant === "red" || quadrant.quadrant === "blue" ? 0 : 7;
      const row =
        quadrant.quadrant === "red" || quadrant.quadrant === "yellow" ? 0 : 7;
      expect(quadrant.rows[row]?.[corner]?.strength).toBe(5);
    }
  });
});

describe("meterFor", () => {
  it("is the printed meter while every pick is on it, the fuller one otherwise", () => {
    const printed = all.slice(0, 2);
    const onlyFull = fullMeter
      .flatMap((quadrant) => quadrant.rows.flat())
      .find((feeling) => !all.some((f) => f.id === feeling.id));
    expect(meterFor(printed)).toBe(printedMeter);
    expect(meterFor([])).toBe(printedMeter);
    expect(onlyFull).toBeDefined();
    if (onlyFull) expect(meterFor([...printed, onlyFull])).toBe(fullMeter);
  });
});
