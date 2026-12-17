/** True for a usable measured amount. Missing, zero, negative and non-finite values are "no data". */
export function isPositive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}
