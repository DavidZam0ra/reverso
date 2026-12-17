import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "./content-security-policy";

describe("buildContentSecurityPolicy", () => {
  it("allows scripts only with the request nonce in production", () => {
    const csp = buildContentSecurityPolicy({ nonce: "abc", isDevelopment: false });

    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("adds unsafe-eval only in development", () => {
    const csp = buildContentSecurityPolicy({ nonce: "abc", isDevelopment: true });

    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("lets the browser connect to the app only", () => {
    const csp = buildContentSecurityPolicy({ nonce: "abc", isDevelopment: false });

    expect(csp).toContain("connect-src 'self';");
  });
});

describe("style-src", () => {
  it("requires the nonce in production", () => {
    const csp = buildContentSecurityPolicy({ nonce: "abc", isDevelopment: false });

    expect(csp).toContain("style-src 'self' 'nonce-abc'");
    expect(csp).not.toContain("'unsafe-inline'");
  });

  it("allows inline styles only in development, for the Next.js dev overlay", () => {
    const csp = buildContentSecurityPolicy({ nonce: "abc", isDevelopment: true });

    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
  });
});
