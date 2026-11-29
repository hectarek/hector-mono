import { describe, expect, it } from "bun:test";
import { chartCeiling, chartTicks } from "@/src/lib/chart-ceiling";

describe("a chart's ceiling", () => {
  it("is the first round amount at or above the largest value", () => {
    expect(chartCeiling(0)).toBe(1_000);
    expect(chartCeiling(233_979)).toBe(250_000);
    expect(chartCeiling(250_000)).toBe(250_000);
    expect(chartCeiling(250_001)).toBe(500_000);
    expect(chartCeiling(994_412)).toBe(1_000_000);
  });

  it("holds while the largest value moves within one step", () => {
    expect(chartCeiling(260_000)).toBe(chartCeiling(480_000));
  });

  it("falls back to the value itself past the last round amount", () => {
    expect(chartCeiling(9e9)).toBe(9e9);
  });
});

describe("a chart's ticks", () => {
  it("land on round amounts for every kind of ceiling", () => {
    expect(chartTicks(1_000_000)).toEqual([
      0, 250_000, 500_000, 750_000, 1_000_000,
    ]);
    expect(chartTicks(250_000)).toEqual([
      0, 50_000, 100_000, 150_000, 200_000, 250_000,
    ]);
    expect(chartTicks(500_000)).toEqual([
      0, 100_000, 200_000, 300_000, 400_000, 500_000,
    ]);
  });
});
