export const SIGN_IN_PATH = "/entrar";
export const CONSENT_PATH = "/consentimiento";
export const HOME_PATH = "/calendario";

const PUBLIC_PATHS = ["/", SIGN_IN_PATH, "/registro", "/recuperar", "/restablecer", "/privacidad", "/offline", "/ui"];

/** Everything else needs a session, so a new page is private unless it is listed here. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.includes(pathname);
}
