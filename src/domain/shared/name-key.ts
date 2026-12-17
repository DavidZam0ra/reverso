/** To compare names as people write them: "Press de Banca" and "press de banca " are the same. */
export function nameKey(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}
