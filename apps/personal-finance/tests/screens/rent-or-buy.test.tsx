import { afterEach, describe, expect, it } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RentOrBuyCalculator } from "@/app/rent-or-buy/rent-or-buy-calculator";

// docs/finance-math.md, Example 16.
const EXAMPLE_SENTENCE =
  "Renting costs $42,948 less over 7 years, about $511 a month. Buying doesn't cost less for any stay up to 30 years.";

function liveRegion(): HTMLElement {
  const region = document.querySelector<HTMLElement>(
    '[aria-live="polite"][aria-atomic="true"]',
  );
  if (!region) throw new Error("No live region");
  return region;
}

function assumptions(): HTMLDetailsElement {
  const details = document.querySelector("details");
  if (!details) throw new Error("No assumptions");
  return details;
}

afterEach(() => {
  window.history.replaceState(null, "", "/rent-or-buy");
});

describe("the rent-or-buy calculator", () => {
  it("opens on the example's answer, with both totals in today's dollars", () => {
    render(<RentOrBuyCalculator />);
    expect(liveRegion().textContent).toBe(EXAMPLE_SENTENCE);
    // Each total shows twice: in its card and in the table
    expect(screen.getAllByText("$186,277")).toHaveLength(2);
    expect(screen.getAllByText("$229,225")).toHaveLength(2);
    expect(assumptions().open).toBe(false);
  });

  it("answers for a new stay as it's typed", async () => {
    render(<RentOrBuyCalculator />);
    fireEvent.change(screen.getByLabelText("Years you'd stay"), {
      target: { value: "30" },
    });
    await waitFor(() =>
      expect(liveRegion().textContent).toStartWith(
        "Renting costs $92,758 less over 30 years",
      ),
    );
  });

  it("gives NerdWallet's kind of answer once other deductions pass the standard one", async () => {
    render(<RentOrBuyCalculator />);
    fireEvent.change(
      screen.getByLabelText("Other deductions you'd list, a year"),
      { target: { value: "16,100" } },
    );
    await waitFor(() =>
      expect(liveRegion().textContent).toContain(
        "Buying costs less if you stay 13 years or longer.",
      ),
    );
  });

  it("opens the assumptions on a wrong one from a shared link, and names its fix", async () => {
    window.history.replaceState(null, "", "/rent-or-buy#inflation=99");
    render(<RentOrBuyCalculator />);
    await waitFor(() =>
      expect(liveRegion().textContent).toBe("Enter inflation from 0% to 25%"),
    );
    expect(assumptions().open).toBe(true);
    expect(
      screen.getByLabelText("Inflation a year").getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("keeps the numbers out of the address when Share copies the link", async () => {
    const copied: string[] = [];
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          copied.push(text);
        },
      },
      configurable: true,
    });
    render(<RentOrBuyCalculator />);
    fireEvent.change(screen.getByLabelText("Rent a month"), {
      target: { value: "2,450" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Share these numbers" }),
    );
    await screen.findByText("Link copied. It holds these numbers.");
    expect(copied[0]).toContain("#rent=2%2C450");
    expect(window.location.hash).toBe("");
  });
});
