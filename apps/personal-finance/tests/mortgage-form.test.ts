import { describe, expect, it } from "bun:test";
import {
  EXAMPLE_FORM,
  fromHash,
  readForm,
  switchUnit,
  toHash,
} from "@/app/mortgage/mortgage-form";

describe("the mortgage form", () => {
  it("reads the example as the page's worked example", () => {
    const reading = readForm(EXAMPLE_FORM);
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;
    expect(reading.input).toMatchObject({
      price: 350_000,
      down: 35_000,
      rate: 0.0721,
      years: 30,
      taxYearly: 3_150,
      insuranceYearly: 2_470,
      hoaMonthly: 0,
    });
  });

  it("refuses a down payment above the price, never a negative loan", () => {
    const reading = readForm({
      ...EXAMPLE_FORM,
      downUnit: "dollars",
      text: { ...EXAMPLE_FORM.text, down: "400,000" },
    });
    expect(reading).toEqual({
      ok: false,
      problem:
        "Enter a down payment no more than the home's price to see your payment",
      field: "down",
    });
  });

  it("keeps the same amount when the down payment switches between percent and dollars", () => {
    const dollars = switchUnit(EXAMPLE_FORM, "down", "dollars");
    expect(dollars.downUnit).toBe("dollars");
    expect(dollars.text.down).toBe("35,000");
    const back = switchUnit(dollars, "down", "percent");
    expect(back.text.down).toBe("10");
  });

  it("keeps the same tax when it switches to dollars a year", () => {
    expect(switchUnit(EXAMPLE_FORM, "tax", "dollars").text.tax).toBe("3,150");
  });

  it("round-trips through a shared link's hash", () => {
    const form = {
      ...EXAMPLE_FORM,
      text: { ...EXAMPLE_FORM.text, price: "425,000", years: "15" },
      start: { month: 6, year: 2028 },
    };
    expect(fromHash(`#${toHash(form)}`)).toEqual(form);
  });

  it("opens a link with a broken value on that field's fix, never a wrong number", () => {
    const form = fromHash("#price=abc&years=30");
    expect(form).not.toBeNull();
    if (!form) return;
    expect(readForm(form)).toEqual({
      ok: false,
      problem: "Enter a home price as a number to see your payment",
      field: "price",
    });
  });

  it("keeps a dollar amount that isn't a round percent when it switches to percent and back", () => {
    const dollars = {
      ...EXAMPLE_FORM,
      downUnit: "dollars" as const,
      text: { ...EXAMPLE_FORM.text, price: "425,000", down: "37,500" },
    };
    const percent = switchUnit(dollars, "down", "percent");
    expect(percent.text.down).toBe("8.8235");
    const reading = readForm(percent);
    expect(reading.ok && Math.round(reading.input.down)).toBe(37_500);
  });

  it("refuses a home price of $0 on the price field", () => {
    const reading = readForm({
      ...EXAMPLE_FORM,
      text: { ...EXAMPLE_FORM.text, price: "0" },
    });
    expect(reading.ok).toBe(false);
    if (reading.ok) return;
    expect(reading.field).toBe("price");
  });

  it("opens a shared link whose start year the Year menu doesn't list on the example's start", () => {
    expect(fromHash("#price=300000&start=2099-01")?.start).toEqual(
      EXAMPLE_FORM.start,
    );
    expect(fromHash("#price=300000&start=2030-06")?.start).toEqual({
      month: 6,
      year: 2030,
    });
  });

  it("ignores a hash that carries no fields", () => {
    expect(fromHash("")).toBeNull();
    expect(fromHash("#topics")).toBeNull();
  });
});
