import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

describe("contrastRatio", () => {
  it("gives 21 for black on white and 1 for equal colors", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#c8f53a", "#0d0f12")).toBeCloseTo(contrastRatio("#0d0f12", "#c8f53a"), 10);
  });

  it("rejects colors that are not #rrggbb", () => {
    expect(() => contrastRatio("red", "#000000")).toThrow();
  });
});
