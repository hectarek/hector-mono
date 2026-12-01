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
    // The month's parts add up to the sentence's amount.
    expect(screen.getByText("Your $2,792 month")).toBeTruthy();
    expect(
      screen.getByText(/PMI ends on its own after 9 years and 10 months/),
    ).toBeTruthy();
    expect(
      screen.getByText(/drop it sooner, from July 2035, when you'll owe 80%/),
    ).toBeTruthy();
    expect(
      screen.getByText("Cash at closing").parentElement?.textContent,
    ).toContain("$45,500");
    // Everything you'd pay counts the cash at closing: $960,792.39 + $45,500.
    expect(screen.getByText("$1,006,292")).toBeTruthy();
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
    expect(screen.queryByText(/PMI ends on its own/)).toBeNull();
  });

  it("marks the down payment wrong when it's more than the price in dollars", async () => {
    render(<MortgageCalculator />);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Dollars" })[0] as HTMLElement,
    );
    fireEvent.change(screen.getByLabelText("Down payment"), {
      target: { value: "400,000" },
    });
    await waitFor(() =>
      expect(
        screen.getByLabelText("Down payment").getAttribute("aria-invalid"),
      ).toBe("true"),
    );
  });

  it("keeps the numbers out of the address while fields change, and when Share copies the link", async () => {
    const copied: string[] = [];
    const writeText = async (text: string) => {
      copied.push(text);
    };
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<MortgageCalculator />);
    fireEvent.change(screen.getByLabelText("Home price"), {
      target: { value: "400,000" },
    });
    expect(window.location.hash).toBe("");
    fireEvent.click(
      screen.getByRole("button", { name: "Share these numbers" }),
    );
    await screen.findByText("Link copied. It holds these numbers.");
    expect(copied[0]).toContain("#price=400%2C000");
    expect(window.location.hash).toBe("");
  });

  it("puts the link in the address bar only when it can't be shared or copied", async () => {
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("denied");
        },
      },
      configurable: true,
    });
    render(<MortgageCalculator />);
    fireEvent.click(
      screen.getByRole("button", { name: "Share these numbers" }),
    );
    await screen.findByText(
      "The link is in the address bar. Copy it from there.",
    );
    expect(window.location.hash).toContain("price=350%2C000");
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
