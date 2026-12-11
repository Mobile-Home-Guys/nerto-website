/**
 * The cabinet door each Atlantic cabinet finish comes with.
 *
 * The designer repaints a home's own photograph, so its cabinets keep the
 * doors that home was photographed with. Atlantic's décor guide shows each
 * cabinet colour AS a door, so the door shown here is the guide's own
 * picture of it (the same crop as the swatch), described by what the picture
 * shows: a flat recessed-panel door.
 */
export type Door = {
  /** The door as a buyer would say it. */
  style: string;
  /** The door, as a path under `public/`. */
  image: string;
};

const door = (id: string, finish: string): Door => ({
  style: `Recessed-panel door, ${finish}`,
  image: `/customizer/swatches/atlantic/cabinets-${id}.webp`,
});

const DOORS: Record<string, Door> = {
  hickory: door("hickory", "natural hickory"),
  hawthorne: door("hawthorne", "dark stained"),
  "ozark-shadow": door("ozark-shadow", "painted gray"),
  antelope: door("antelope", "warm stained"),
  white: door("white", "painted white"),
};

/** The door for a cabinet finish id, if the guide shows one. */
export function doorFor(finishId: string): Door | undefined {
  return DOORS[finishId];
}
