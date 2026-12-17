/**
 * An IANA name such as `Europe/Madrid`. Offsets such as `+01:00` are refused: they ignore
 * daylight saving, and PostgreSQL reads their sign the other way round.
 */
export function isTimeZone(value: string): boolean {
  if (!/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
