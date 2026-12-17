import { describe, expect, it } from "vitest";
import { isPublicPath } from "./routes";

describe("isPublicPath", () => {
  it("opens the pages needed before signing in", () => {
    expect(["/", "/entrar", "/registro", "/privacidad", "/offline"].every(isPublicPath)).toBe(true);
  });

  it("keeps everything else private, also what hangs from a public page", () => {
    expect(["/perfil", "/consentimiento", "/calendario", "/entrar/otra", "/una-pagina-nueva"].some(isPublicPath)).toBe(false);
  });
});
