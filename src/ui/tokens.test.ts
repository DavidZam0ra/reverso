import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SPORT_FAMILIES } from "@/domain/sports/sport-family";
import { contrastRatio } from "./contrast";
import { FAMILY_STYLE } from "./sport-family-styles";

const tokens = Object.fromEntries(
  [
    ...readFileSync(new URL("./tokens.css", import.meta.url), "utf8").matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi),
  ].map((match) => [match[1], match[2]]),
) as Record<string, string>;

function token(name: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`Missing token --color-${name}`);
  return value;
}

const MIN_TEXT_CONTRAST = 4.5;
const MIN_CONTROL_CONTRAST = 3;

function expectContrast(foreground: string, background: string, minimum: number) {
  expect(contrastRatio(token(foreground), token(background))).toBeGreaterThanOrEqual(minimum);
}

describe("Pista tokens", () => {
  it.each(SPORT_FAMILIES)("family %s is readable on its chip and, when planned, on a surface", (family) => {
    const { text, fill } = FAMILY_STYLE[family];
    const color = text.replace("text-", "");
    expectContrast(color, fill.replace("bg-", ""), MIN_TEXT_CONTRAST);
    expectContrast(color, "surface", MIN_TEXT_CONTRAST);
  });

  it.each(["text", "text-muted", "accent", "warn", "changed", "danger"])("%s is readable on every surface", (color) => {
    for (const surface of ["bg", "surface", "surface-2", "nav"]) expectContrast(color, surface, MIN_TEXT_CONTRAST);
  });

  it.each(["accent", "accent-soft", "warn", "warn-soft", "changed", "danger"])("text on %s is readable", (fill) => {
    expectContrast(`on-${fill}`, fill, MIN_TEXT_CONTRAST);
  });

  it("the edge of a field stands out from the page and from the field", () => {
    expectContrast("border-control", "bg", MIN_CONTROL_CONTRAST);
    expectContrast("border-control", "surface", MIN_CONTROL_CONTRAST);
  });
});
