/** Wheel units on the 1/10 (or 1/20) steps: 4 → "4.0", 0.25 → "0.25". */
export const formatUnits = (u: number) => {
  const r = Math.round(u * 100) / 100
  return Math.abs(r * 10 - Math.round(r * 10)) < 1e-6 ? r.toFixed(1) : r.toFixed(2)
}
