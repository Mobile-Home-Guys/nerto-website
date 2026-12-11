import type { SceneKind } from "../homes";

/**
 * The shapes behind /listings/<slug>/customize.
 *
 * A palette is one manufacturer's décor guide, as the guide lays it out:
 * steps (a room each), groups (one thing a buyer picks — siding, cabinets),
 * finishes (the choices for it). Kept plain data so the server can check a
 * build against it and the page can draw it, from the same list.
 */
export type Finish = {
  id: string;
  label: string;
  /** The guide's own swatch, cropped from it, as a path under `public/`. */
  swatch?: string;
  /** The swatch's median colour, for a flat chip. */
  color?: string;
  /** Only where the guide itself says so. Absent means the guide does not say. */
  tier?: "standard" | "upgrade";
  /** A short fact the guide prints beside it: a tile size, an option it allows. */
  tag?: string;
};

export type Group = {
  id: string;
  label: string;
  note?: string;
  /** May be left as "none" — an accent wall is something you add, not a surface every home has. */
  optional?: boolean;
  finishes: Finish[];
};

export type Step = {
  id: string;
  label: string;
  /** Which of the home's photographs this room is shown on, when it has one. */
  scene: SceneKind;
  groups: Group[];
};

export type Palette = {
  /** "Atlantic Homes décor guide" — the page says where the choices come from. */
  name: string;
  /** The guide's own date line. */
  read: string;
  /** The guide's caveat, in plain words, shown once. */
  caveat: string;
  steps: Step[];
};

/** A build: group id → finish id ("none" for an optional group left off). */
export type Picks = Record<string, string>;
