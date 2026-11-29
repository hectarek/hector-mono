import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { STEPS } from "@/src/content/steps";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
}));

const { StepView } = await import("@/app/_components/walkthrough/step-view");

describe("a walkthrough step's reveal", () => {
  it("shows its question, keeps its answer behind a tap, and ignores swipes", () => {
    const index = STEPS.findIndex(
      (step) => step.slug === "a-hundred-dollars-for-two-years",
    );
    render(<StepView index={index} />);
    const question = screen.getByText(
      "How much after two years? Guess, then tap.",
    );
    const reveal = question.closest("details");
    expect(reveal?.open).toBe(false);
    expect(reveal?.hasAttribute("data-swipe-ignore")).toBe(true);
    expect(reveal?.textContent).toContain("$121, not $120.");
    // The answer's marked word links to its definition, as in a text block. It's inside the
    // closed reveal, so it isn't in the accessibility tree until the reveal opens.
    expect(
      reveal?.querySelector('a[href="/words#compound-growth"]')?.textContent,
    ).toBe("compound growth");
  });
});
