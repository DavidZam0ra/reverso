const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;

const pad = (value: number) => String(value).padStart(2, "0");

/** Formats seconds as "m:ss", or "h:mm:ss" from one hour on. Rounds to the nearest second. */
export function formatDuration(durationS: number): string {
  // Round first: rounding only the seconds part would produce 4:60.
  const total = Math.round(durationS);
  const hours = Math.floor(total / SECONDS_PER_HOUR);
  const minutes = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = total % SECONDS_PER_MINUTE;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const CLOCK_PATTERN = /^(?:(\d{1,3}):(?=\d{2}:))?(\d{1,3}):([0-5]\d)$/;
const NOTEBOOK_PATTERN = /^(?:(\d{1,3})h)?(?:(\d{1,3})(?:'|$))?(?:([0-5]?\d)"?)?$/;

/**
 * Parses the notations of the paper log into seconds: "45:00", "2:20:00", "45'", "4'49\"",
 * "4'49" and "2h20'". Two-part clocks are minutes and seconds. Returns null when the text is
 * not a duration; a bare number is rejected because its unit is unknown.
 */
export function parseDuration(text: string): number | null {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, "").replace(/[’′]/g, "'").replace(/[”″]/g, '"');
  if (!/[:h']/.test(normalized)) return null;

  const match = CLOCK_PATTERN.exec(normalized) ?? NOTEBOOK_PATTERN.exec(normalized);
  if (!match) return null;

  const [hours, minutes, seconds] = match.slice(1).map((part) => Number(part ?? 0)) as [number, number, number];
  if (match[1] !== undefined && minutes >= SECONDS_PER_MINUTE) return null;
  return hours * SECONDS_PER_HOUR + minutes * SECONDS_PER_MINUTE + seconds;
}
