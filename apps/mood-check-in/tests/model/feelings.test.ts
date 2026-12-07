import { describe, expect, it } from "bun:test";
import { meter } from "../../src/model/feelings";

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
