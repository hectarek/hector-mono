import { describe, expect, it } from "bun:test";
import {
  EXAMPLE_FORM,
  fromHash,
  readForm,
  switchDownUnit,
  toHash,
} from "@/app/rent-or-buy/rent-or-buy-form";

const withText = (text: Partial<typeof EXAMPLE_FORM.text>) => ({
  ...EXAMPLE_FORM,
  text: { ...EXAMPLE_FORM.text, ...text },
});

describe("the rent-or-buy form", () => {
  it("reads the example as the page's worked example", () => {
    const reading = readForm(EXAMPLE_FORM);
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;
    expect(reading.input).toMatchObject({
      rent: 2_000,
      depositMonths: 1,
      rentGrowth: 0.03,
      home: {
        price: 350_000,
        down: 35_000,
        rate: 0.0721,
        years: 30,
        taxYearly: 3_150,
        insuranceYearly: 2_470,
        closingRate: 0.03,
      },
      maintenanceRate: 0.03,
      homeGrowth: 0.045,
      filing: "single",
      otherDeductions: 0,
      stay: 7,
    });
    expect(reading.input.home.pmiRate).toBeCloseTo(0.007, 12);
  });

  it("names the range for a stay outside 1 to 30 years", () => {
    for (const stay of ["0", "31", "2.5"]) {
      expect(readForm(withText({ stay }))).toEqual({
        ok: false,
        problem: "Enter how long you'd stay from 1 to 30, in whole years",
        field: "stay",
      });
    }
  });

  it("takes a deposit in months of rent, parts of a month included", () => {
    const reading = readForm(withText({ deposit: "1.5" }));
    expect(reading.ok && reading.input.depositMonths).toBe(1.5);
    expect(readForm(withText({ deposit: "13" }))).toEqual({
      ok: false,
      problem: "Enter a security deposit from 0 to 12 months",
      field: "deposit",
    });
  });

  it("refuses a down payment above the price, never a negative loan", () => {
    const reading = readForm({
      ...withText({ down: "400,000" }),
      downUnit: "dollars",
    });
    expect(reading).toEqual({
      ok: false,
      problem:
        "Enter a down payment no more than the home's price to compare renting and buying",
      field: "down",
    });
  });

  it("keeps the same amount when the down payment switches units", () => {
    const dollars = switchDownUnit(EXAMPLE_FORM, "dollars");
    expect(dollars.text.down).toBe("35,000");
    expect(switchDownUnit(dollars, "percent").text.down).toBe("10");
  });

  it("opens a shared link with the same numbers and choices", () => {
    const form = {
      ...withText({ rent: "2,450", stay: "12" }),
      term: 15 as const,
      filing: "joint" as const,
    };
    expect(fromHash(`#${toHash(form)}`)).toEqual(form);
  });

  it("opens a broken value from a link on its fix, never a number", () => {
    const opened = fromHash("#stay=45");
    expect(opened?.text.stay).toBe("45");
    if (!opened) return;
    expect(readForm(opened)).toMatchObject({ ok: false, field: "stay" });
  });

  it("ignores a link with none of its fields, and a choice it doesn't know", () => {
    expect(fromHash("#something-else")).toBeNull();
    const opened = fromHash("#rent=1500&term=20&filing=other&downIn=euros");
    expect(opened).toMatchObject({
      term: 30,
      filing: "single",
      downUnit: "percent",
    });
  });
});
