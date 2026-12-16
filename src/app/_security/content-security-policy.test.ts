import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, toOrigin } from "./content-security-policy";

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

  it("lets the browser reach the backend origin and nothing else", () => {
    const csp = buildContentSecurityPolicy({
      nonce: "abc",
      isDevelopment: false,
      backendOrigin: "https://backend.example.com",
    });

    expect(csp).toContain("connect-src 'self' https://backend.example.com;");
  });
});

describe("toOrigin", () => {
  it("strips the path from a URL", () => {
    expect(toOrigin("https://backend.example.com/auth")).toBe("https://backend.example.com");
  });

  it("returns undefined for missing or invalid values", () => {
    expect(toOrigin(undefined)).toBeUndefined();
    expect(toOrigin("not a url")).toBeUndefined();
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
