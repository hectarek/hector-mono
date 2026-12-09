import { describe, expect, it } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { GrowthCalculator } from "@/app/compound-growth/growth-calculator";

const EXAMPLE_SENTENCE =
  "Putting in $200 a month for 30 years at 7% a year, you'd have about $233,979.";

// The one live region on the page: it must hold only the headline sentence or the fix.
function liveRegion(): HTMLElement {
  const regions = document.querySelectorAll<HTMLElement>("[aria-live]");
  expect(regions.length).toBe(1);
  const [region] = regions;
  if (!region) throw new Error("No live region");
  return region;
}

// The block under the sentence: the parts, the chart and the table.
function resultBody(): HTMLElement {
  const body = screen
    .getByText("What you put in", { selector: "dt" })
    .closest("dl")?.parentElement;
  if (!body) throw new Error("No result body");
  return body;
}

describe("the growth calculator", () => {
  it("prerenders the example's result, with the note for a browser that can't run the page", () => {
    const html = renderToString(<GrowthCalculator />);
    expect(html).toContain(EXAMPLE_SENTENCE.replace("'", "&#x27;"));
    expect(html).toContain("They change as you type once the page has loaded");
    // The parts and the table are in the page too. recharts 3.11 draws the chart's lines only
    // once the page's code runs, so the table carries the numbers until then.
    expect(html).toContain(">$72,000</dd>");
    expect(html).toContain(">$233,979</td>");
  });

  it("drops the note once the page's code runs", () => {
    render(<GrowthCalculator />);
    expect(
      screen.queryByText(/They change as you type once the page has loaded/),
    ).toBeNull();
  });

  it("hides the result's numbers while the deposit is empty, keeping their place, and names the fix", async () => {
    render(<GrowthCalculator />);
    expect(liveRegion().textContent).toBe(EXAMPLE_SENTENCE);
    expect(resultBody().classList.contains("invisible")).toBe(false);

    fireEvent.change(screen.getByLabelText("Deposit"), {
      target: { value: "" },
    });

    // visibility: hidden keeps the block's height, and its last numbers can't be seen or read.
    expect(resultBody().classList.contains("invisible")).toBe(true);
    expect(resultBody().textContent).toContain("$233,979");
    expect(screen.getByLabelText("Deposit").getAttribute("aria-invalid")).toBe(
      "true",
    );
    await waitFor(() =>
      expect(liveRegion().textContent).toBe(
        "Enter a deposit to see what it grows to",
      ),
    );

    fireEvent.change(screen.getByLabelText("Deposit"), {
      target: { value: "$300" },
    });

    expect(resultBody().classList.contains("invisible")).toBe(false);
    expect(screen.getByLabelText("Deposit").hasAttribute("aria-invalid")).toBe(
      false,
    );
    await waitFor(() =>
      expect(liveRegion().textContent).toBe(
        "Putting in $300 a month for 30 years at 7% a year, you'd have about $350,969.",
      ),
    );
  });

  it("changes the live region once per settled edit, to the sentence alone", async () => {
    render(<GrowthCalculator />);
    const region = liveRegion();
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      seen.push(region.textContent ?? "");
    });
    observer.observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    const deposit = screen.getByLabelText("Deposit");
    // Typed a key at a time, with a pause between keys shorter than the settle time.
    for (const typed of ["2", "25", "250"]) {
      fireEvent.change(deposit, { target: { value: typed } });
      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    const settled =
      "Putting in $250 a month for 30 years at 7% a year, you'd have about $292,474.";
    await waitFor(() => expect(region.textContent).toBe(settled));
    // Give a second announcement time to arrive, if one were coming.
    await new Promise((resolve) => setTimeout(resolve, 700));
    observer.disconnect();
    expect([...new Set(seen)]).toEqual([settled]);
  });

  it("reads a comma in the return field as a decimal point", async () => {
    render(<GrowthCalculator />);
    fireEvent.change(screen.getByLabelText("Yearly return"), {
      target: { value: "6,5" },
    });
    await waitFor(() =>
      expect(liveRegion().textContent).toContain("at 6.5% a year"),
    );
  });

  it("in today's dollars, asks for inflation and says when inflation took more than the return gave", async () => {
    render(<GrowthCalculator />);
    expect(screen.queryByLabelText("Inflation a year")).toBeNull();

    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByLabelText("Inflation a year")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Yearly return"), {
      target: { value: "0" },
    });

    expect(
      screen.getByText("Lost to inflation, after growth", { selector: "dt" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(liveRegion().textContent).toContain(
        "in today's dollars, at 3% inflation: less than",
      ),
    );
  });

  it("with yearly deposits that stop early, says the money then keeps growing", async () => {
    render(<GrowthCalculator />);
    fireEvent.click(screen.getByRole("button", { name: "Each year" }));
    fireEvent.change(screen.getByLabelText("Keep putting money in for"), {
      target: { value: "10" },
    });
    await waitFor(() =>
      expect(liveRegion().textContent).toContain(
        "Putting in $200 a year for 10 years, then letting it grow until year 30, at 7% a year",
      ),
    );
  });

  it("puts the answer before the fields, so it stays in view while they change (R27)", () => {
    render(<GrowthCalculator />);
    const answer = liveRegion();
    const deposit = screen.getByLabelText("Deposit");
    // The answer comes first in the page's order, in the panel that stays in view.
    expect(
      answer.compareDocumentPosition(deposit) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const panel = answer.closest(".sticky");
    expect(panel).not.toBeNull();
    expect(panel?.contains(deposit)).toBe(false);
  });

  it("moves the deposit with its slider, and the answer follows", async () => {
    render(<GrowthCalculator />);
    // Base UI keeps a thumb hidden until it has measured the track, which happy-dom never lays
    // out, so the range input is found by its name rather than through the accessibility tree.
    const slider = document.querySelector<HTMLInputElement>(
      'input[type="range"][aria-label="Slide to set deposit"]',
    );
    if (!slider) throw new Error("No deposit slider");
    expect(slider.getAttribute("aria-valuetext")).toBe("$200");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect((screen.getByLabelText("Deposit") as HTMLInputElement).value).toBe(
      "225",
    );
    await waitFor(() =>
      expect(liveRegion().textContent).toContain("Putting in $225 a month"),
    );
  });

  it("keeps every focus stop out of the chart", () => {
    // happy-dom lays nothing out, so recharts would measure 0 by 0 and draw nothing: give the
    // chart a phone's width. recharts measures its container's clientWidth and clientHeight,
    // which happy-dom defines as getters on HTMLElement, and spyOn can't stub a getter.
    const layout = { clientWidth: 320, clientHeight: 256 };
    const originals = Object.entries(layout).map(([name, value]) => {
      const original = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        name,
      );
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        get: () => value,
      });
      return [name, original] as const;
    });
    render(<GrowthCalculator />);
    for (const [name, original] of originals) {
      if (original)
        Object.defineProperty(HTMLElement.prototype, name, original);
      else Reflect.deleteProperty(HTMLElement.prototype, name);
    }
    const chart = document
      .querySelector<HTMLElement>('[data-slot="chart"]')
      ?.closest<HTMLElement>('[aria-hidden="true"]');
    if (!chart) throw new Error("No chart hidden from screen readers");
    // The chart drew, so the check below has something to look in.
    expect(chart.querySelector("svg")).not.toBeNull();
    expect(
      chart.querySelectorAll(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ).length,
    ).toBe(0);
  });

  it("reads any year's numbers by keyboard, from a range input over the years", () => {
    render(<GrowthCalculator />);
    const years = screen.getByRole("slider", { name: "Read a year's numbers" });
    fireEvent.focus(years);
    expect(years.getAttribute("aria-valuetext")).toBe(
      "At the start: What you put in $0, What it earned $0, What it grew to $0.",
    );
    fireEvent.change(years, { target: { value: "30" } });
    expect(years.getAttribute("aria-valuetext")).toBe(
      "After 30 years: What you put in $72,000, What it earned $161,979, What it grew to $233,979.",
    );
    // The same numbers show in the strip under the chart, which a reader can put away.
    expect(screen.getByText("After 30 years")).toBeTruthy();
    fireEvent.keyDown(years, { key: "Escape" });
    expect(screen.queryByText("After 30 years")).toBeNull();
  });
});
