import { downFromPercent } from "@/src/finance/mortgage";

// A field that takes dollars or a percent of the home's price: the down payment, and the
// mortgage page's property tax.
export type AmountUnit = "dollars" | "percent";

export const shownNumber = (value: number) => value.toLocaleString("en-US");

// The same amount in the other unit, as the field's new text (U6). A percent keeps four
// decimals, so it reads back as the same dollars: $37,500 of $425,000 is 8.8235%, where 8.82%
// would read back as $37,485.
export function amountText(
  to: AmountUnit,
  price: number,
  amount: number,
): string {
  return to === "dollars"
    ? shownNumber(downFromPercent(price, amount))
    : String(Math.round((amount / price) * 1_000_000) / 10_000);
}

// A unit from a shared link, or the fallback for anything else.
export const unitFrom = (
  value: string | null,
  fallback: AmountUnit,
): AmountUnit =>
  value === "dollars" || value === "percent" ? value : fallback;
