import { describe, expect, it } from "bun:test";
import { countedUrl } from "@/src/lib/counted-url";

describe("a page count's URL", () => {
  it("drops a shared link's numbers after the #", () => {
    expect(
      countedUrl("https://finance.example/mortgage#price=500000&down=20"),
    ).toBe("https://finance.example/mortgage");
  });

  it("drops a query, and a query followed by a hash", () => {
    expect(countedUrl("https://finance.example/words?topic=housing")).toBe(
      "https://finance.example/words",
    );
    expect(countedUrl("https://finance.example/mortgage?a=1#price=1")).toBe(
      "https://finance.example/mortgage",
    );
  });

  it("keeps a plain path as it is", () => {
    expect(countedUrl("https://finance.example/start/why-money-matters")).toBe(
      "https://finance.example/start/why-money-matters",
    );
  });
});
