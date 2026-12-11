import type { Listing } from "../homes";
import { listings } from "../homes";
import { ATLANTIC_PALETTE } from "./atlantic";
import type { Palette } from "./types";

export type { Finish, Group, Palette, Picks, Step } from "./types";
export { buildLines, cleanPicks, pickCount } from "./build";

/**
 * Which homes have a customizer, and with whose choices.
 *
 * A home gets one when its manufacturer's décor guide is in this folder —
 * today Atlantic Homes', which covers every Atlantic plan on the site. Pine
 * Grove and Pleasant Valley get one the day their guides are added here; a
 * palette is keyed by the `builder` the catalogue already records, so adding
 * one is one line below and no per-home work.
 */
const PALETTES: Record<string, Palette> = {
  "Atlantic Homes": ATLANTIC_PALETTE,
};

export function paletteFor(listing: Pick<Listing, "builder">): Palette | undefined {
  return listing.builder ? PALETTES[listing.builder] : undefined;
}

export function customizableListings(): Listing[] {
  return listings.filter((l) => paletteFor(l));
}
