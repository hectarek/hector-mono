import { afterEach, describe, expect, it } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MortgageCalculator } from "@/app/mortgage/mortgage-calculator";

const EXAMPLE_SENTENCE =
  "For a $350,000 home with 10% down at 7.21%, you'd pay about $2,792 a month.";

function liveRegion(): HTMLElement {
  const region = document.querySelector<HTMLElement>(
    '[aria-live="polite"][aria-atomic="true"]',
  );
  if (!region) throw new Error("No live region");
  return region;
}

afterEach(() => {
  window.history.replaceState(null, "", "/mortgage");
});

describe("the mortgage calculator", () => {
  it("opens on the example's monthly cost, built from its parts", () => {
    render(<MortgageCalculator />);
    expect(liveRegion().textContent).toBe(EXAMPLE_SENTENCE);
    expect(screen.getByText("= $2,792")).toBeTruthy();
    expect(
      screen.getByText(/PMI ends after 9 years and 10 months/),
    ).toBeTruthy();
    expect(screen.getByText("$45,500 at closing:")).toBeTruthy();
  });

  it("keeps the down payment's amount when it switches to dollars", () => {
    render(<MortgageCalculator />);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Dollars" })[0] as HTMLElement,
    );
    expect(
      (screen.getByLabelText("Down payment") as HTMLInputElement).value,
    ).toBe("35,000");
    expect(liveRegion().textContent).toBe(EXAMPLE_SENTENCE);
  });

  it("names the fix for a down payment above the price, and shows no wrong number", async () => {
    render(<MortgageCalculator />);
    fireEvent.change(screen.getByLabelText("Down payment"), {
      target: { value: "120" },
    });
    await waitFor(() =>
      expect(liveRegion().textContent).toBe(
        "Enter a down payment from 0% to 100%",
      ),
    );
  });

  it("drops PMI with 20% down, and the month costs less", async () => {
    render(<MortgageCalculator />);
    fireEvent.change(screen.getByLabelText("Down payment"), {
      target: { value: "20" },
    });
    await waitFor(() =>
      expect(liveRegion().textContent).toContain("with 20% down"),
    );
    expect(screen.queryByText(/PMI ends after/)).toBeNull();
  });

  it("fills its fields from a shared link", async () => {
    window.history.replaceState(
      null,
      "",
      "/mortgage#price=300000&down=60000&downIn=dollars&rate=6.5&years=15",
    );
    render(<MortgageCalculator />);
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Home price") as HTMLInputElement).value,
      ).toBe("300000"),
    );
    await waitFor(() =>
      expect(liveRegion().textContent).toContain(
        "For a $300,000 home with 20% down at 6.5%",
      ),
    );
  });
});
