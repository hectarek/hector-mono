import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { STEPS } from "@/src/content/steps";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
}));

const { StepView } = await import("@/app/_components/walkthrough/step-view");

function showHundredDollars() {
  const index = STEPS.findIndex(
    (step) => step.slug === "a-hundred-dollars-for-two-years",
  );
  render(<StepView index={index} />);
}

describe("the $100 slide", () => {
  it("keeps the second year's amount behind the question mark, and a swipe there doesn't change the step", () => {
    showHundredDollars();
    const guess = screen.getByText("Guess, then tap to see").closest("details");
    expect(guess?.open).toBe(false);
    expect(guess?.hasAttribute("data-swipe-ignore")).toBe(true);
    expect(guess?.textContent).toContain("$121");
  });

  it("explains the $121 behind a tap, with its marked word linking to the definition", () => {
    showHundredDollars();
    const reveal = screen.getByText("Why $121, not $120?").closest("details");
    expect(reveal?.open).toBe(false);
    expect(reveal?.hasAttribute("data-swipe-ignore")).toBe(true);
    expect(reveal?.textContent).toContain("so it earns $11");
    // It's inside the closed reveal, so it isn't in the accessibility tree until it opens.
    expect(
      reveal?.querySelector('a[href="/words#compound-growth"]')?.textContent,
    ).toBe("compound growth");
  });
});
