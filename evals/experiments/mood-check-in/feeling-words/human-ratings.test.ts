import { describe, expect, it } from "bun:test";
import { readNrcVad, readWarriner } from "./human-ratings.mjs";

describe("readNrcVad", () => {
  it("puts valence and arousal from -1 to 1 on the meter's 1 to 9", () => {
    const text =
      "term\tvalence\tarousal\tdominance\nangry\t-0.750\t0.500\t0.100\nburnt out\t0.000\t-1.000\t0.000\n";
    const ratings = readNrcVad(text);
    expect(ratings.get("angry")).toEqual({ pleasantness: 2, energy: 7 });
    expect(ratings.get("burned out")).toEqual({ pleasantness: 5, energy: 1 });
    expect(ratings.size).toBe(2);
  });
});

describe("readWarriner", () => {
  it("reads each lemma's mean valence and arousal by column name", () => {
    const csv =
      ",Word,V.Mean.Sum,V.SD.Sum,V.Rat.Sum,A.Mean.Sum\n1,calm,6.89,1.5,20,1.67\n2,tense,3.2,1.1,21,6.05\n";
    const ratings = readWarriner(csv);
    expect(ratings.get("calm")).toEqual({ pleasantness: 6.89, energy: 1.67 });
    expect(ratings.get("tense")).toEqual({ pleasantness: 3.2, energy: 6.05 });
  });
});
