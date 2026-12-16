import { describe, expect, it } from "vitest";
import { hasValidCronSecret } from "./cron-secret";

const SECRET = "s".repeat(40);

describe("hasValidCronSecret", () => {
  it("accepts the configured secret as a bearer token", () => {
    expect(hasValidCronSecret(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  it.each([
    ["no header", null],
    ["wrong secret", `Bearer ${"x".repeat(40)}`],
    ["secret without the Bearer scheme", SECRET],
    ["a prefix of the secret", `Bearer ${SECRET.slice(0, 10)}`],
  ])("rejects %s", (_case, header) => {
    expect(hasValidCronSecret(header, SECRET)).toBe(false);
  });

  it("rejects every request when the secret is not configured", () => {
    expect(hasValidCronSecret("Bearer ", undefined)).toBe(false);
    expect(hasValidCronSecret("Bearer ", "")).toBe(false);
  });

  it("rejects every request when the configured secret is too short", () => {
    expect(hasValidCronSecret("Bearer short", "short")).toBe(false);
  });
});
