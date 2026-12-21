/**
 * What a particular Pine Grove plan allows, and how big it is.
 *
 * The rules are Pine Grove's, quoted from its own pages, and they depend on
 * the plan — which is why a customiser that offers every option on every
 * house would be wrong:
 *
 *   /roof-shingles   "3/12 Pitch Roof (4/12 Pitch on Single-Section Homes)"
 *                    "5/12 Pitch Roof on 28'-Wide and 24'-Wide Multi-Section Homes"
 *                    "7/12 Pitch Roof on 28'-Wide Multi-Section Homes"
 *   /standard-features
 *                    "7'6" Sidewalls Standard (8' Sidewalls are Available)"
 *                    "multi-section home plans starting with NETR have 7'4" sidewalls"
 *
 * A "28'-wide" home is nominal: two 14' sections whose boxes measure 13'4",
 * so the catalogue's 26'8" and 27'4" homes are 28'-wide homes. The 30'8"
 * duplexes are neither 24' nor 28' wide, so they keep the standard pitch.
 */

import type { Listing } from "@/lib/homes";
import { openings, type PlanOpenings } from "./openings.generated";

export type Pitch = 3 | 4 | 5 | 7;

export type PlanSpec = {
  slug: string;
  sections: "single" | "double";
  /** Box width, feet — the manufacturer's dimension, not the nominal one. */
  boxWidth: number;
  /** Box length of the longer section, feet. */
  length: number;
  /** Both lengths, where the two sections differ. */
  sectionLengths: number[];
  standardPitch: Pitch;
  optionalPitches: Pitch[];
  /** Sidewall height, inches. */
  standardSidewall: number;
  optionalSidewalls: number[];
  isNetr: boolean;
  /** Openings read off the manufacturer's drawing, where they passed every check. */
  openings?: PlanOpenings;
};

/** `26'8"` → 26.667. `28'` → 28. `56` → 56. */
export function parseFeet(s: string): number | undefined {
  const m = s.trim().match(/^(\d+)(?:'|’)?\s*(?:(\d+)(?:"|”))?$/);
  if (!m) return undefined;
  return Number(m[1]) + (m[2] ? Number(m[2]) / 12 : 0);
}

/** `26'8" × 52'` and `28' × 56'/40'`. */
export function parseDimensions(d: string): { width: number; lengths: number[] } | undefined {
  const [w, l] = d.split(/\s*[×x]\s*/);
  if (!w || !l) return undefined;
  const width = parseFeet(w);
  const lengths = l.split("/").map((p) => parseFeet(p));
  if (width === undefined || lengths.some((x) => x === undefined)) return undefined;
  return { width, lengths: lengths as number[] };
}

export function planSpec(listing: Listing): PlanSpec | undefined {
  if (listing.builder !== "Pine Grove Homes") return undefined;
  if (listing.sections !== "single" && listing.sections !== "double") return undefined;
  if (!listing.dimensions) return undefined;
  const dims = parseDimensions(listing.dimensions);
  if (!dims) return undefined;

  const { width, lengths } = dims;
  const isNetr = (listing.model ?? listing.name).toUpperCase().startsWith("NETR");
  const single = listing.sections === "single";

  let standardPitch: Pitch = 3;
  let optionalPitches: Pitch[] = [];
  if (single) {
    standardPitch = 4;
  } else if (width >= 26 && width <= 28) {
    optionalPitches = [5, 7];
  } else if (width >= 23.5 && width <= 24) {
    optionalPitches = [5];
  }

  /* NETR multi-sections are 7'4" and Pine Grove does not say the 8' option
     applies to them, so it is not offered there. */
  const netrMulti = isNetr && !single;
  return {
    slug: listing.slug,
    sections: single ? "single" : "double",
    boxWidth: width,
    length: Math.max(...lengths),
    sectionLengths: lengths,
    standardPitch,
    optionalPitches,
    standardSidewall: netrMulti ? 88 : 90,
    optionalSidewalls: netrMulti ? [] : [96],
    isNetr,
    openings: openings[listing.slug],
  };
}

export { ftIn } from "./units";
