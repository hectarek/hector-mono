import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";

// The chart's code never arrives, as on a dropped connection.
mock.module("@/app/_components/calculator/series-chart", () => {
  throw new Error("Failed to load the chart's chunk");
});

const { GrowthCalculator } = await import(
  "@/app/compound-growth/growth-calculator"
);

describe("a calculator whose chart fails to load", () => {
  it("keeps its sentence and table, with a note where the chart was", async () => {
    render(<GrowthCalculator />);
    expect(
      await screen.findByText(
        "The chart didn't load. The tables below have every number.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByLabelText("Deposit")).toBeTruthy();
  });
});
