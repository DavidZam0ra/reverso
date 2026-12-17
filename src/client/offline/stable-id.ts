/**
 * The same id for the same file and account, on any device: importing it twice updates one record, and
 * importing it again after removing it brings it back. A version 8 UUID made from a SHA-256.
 */
export async function stableId(accountId: string, externalId: string): Promise<string> {
  const text = new TextEncoder().encode(`reverso:${accountId}:${externalId}`);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", text)).slice(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x80;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
