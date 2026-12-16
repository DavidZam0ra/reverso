import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SPORT_FAMILIES } from "@/domain/sports/sport-family";
import { contrastRatio } from "./contrast";

const tokens = Object.fromEntries(
  [...readFileSync(new URL("./tokens.css", import.meta.url), "utf8").matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(
    (match) => [match[1], match[2]],
  ),
) as Record<string, string>;

function token(name: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`Missing token --${name}`);
  return value;
}

const MIN_TEXT_CONTRAST = 4.5;

describe("Pista tokens", () => {
  it.each(SPORT_FAMILIES)("family %s has a readable chip", (family) => {
    expect(contrastRatio(token(`fam-${family}-fg`), token(`fam-${family}-bg`))).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  it.each(["bg", "surface"])("muted text is readable on --%s", (surface) => {
    expect(contrastRatio(token("text-muted"), token(surface))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it.each([
    ["text", "bg"],
    ["text", "surface-2"],
    ["accent-on", "accent"],
    ["accent", "accent-soft"],
    ["warn", "warn-soft"],
  ])("--%s on --%s is readable", (foreground, background) => {
    expect(contrastRatio(token(foreground), token(background))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});
