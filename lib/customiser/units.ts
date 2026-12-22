/* Kept apart from `plan.ts`, which imports the generated openings: the
   browser needs this and not those. */

/** Feet and inches for a caption: 7.5 → 7′6″. */
export function ftIn(inches: number): string {
  const total = Math.round(inches);
  const ft = Math.floor(total / 12);
  const inch = total - ft * 12;
  return inch ? `${ft}′${inch}″` : `${ft}′`;
}
