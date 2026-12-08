import { describe, expect, it } from "bun:test";
import { printedMeter } from "../../src/model/feelings";
import { maxPicks, togglePick } from "../../src/model/picks";

const feelings = printedMeter.flatMap((quadrant) => quadrant.rows.flat());
const feeling = (word: string) => {
  const found = feelings.find((f) => f.word === word);
  if (!found) throw new Error(`No ${word} on the meter`);
  return found;
};
const calm = feeling("Calm");
const tired = feeling("Tired");
const hopeful = feeling("Hopeful");
const proud = feeling("Proud");

describe("togglePick", () => {
  it("allows three picks", () => {
    expect(maxPicks).toBe(3);
  });

  it("adds a feeling in the order picked", () => {
    const picks = togglePick(togglePick([], tired), calm);
    expect(picks.map((pick) => pick.word)).toEqual(["Tired", "Calm"]);
  });

  it("removes a feeling that's already picked", () => {
    const picks = togglePick([calm, tired], calm);
    expect(picks.map((pick) => pick.word)).toEqual(["Tired"]);
  });

  it("refuses a fourth pick and returns the same picks", () => {
    const three = [calm, tired, hopeful];
    expect(togglePick(three, proud)).toBe(three);
  });

  it("still removes one when three are picked", () => {
    const picks = togglePick([calm, tired, hopeful], tired);
    expect(picks.map((pick) => pick.word)).toEqual(["Calm", "Hopeful"]);
  });
});
