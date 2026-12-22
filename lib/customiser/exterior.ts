/**
 * The exterior customiser's options — Pine Grove's own, and nothing else.
 *
 * Every name below is Pine Grove's, as published on pinegrovehomes.com: the
 * product pages under /exterior-siding and /exterior-doors, the spec pages
 * (/standard-features, /roof-shingles, /siding-shutters, /doors-ext,
 * /porches), and the option tree of Pine Grove's own Interactive Visualizer
 * (/interactive-exterior). Nothing is invented to fill a gap: Pine Grove
 * publishes no prices, so none appear here.
 *
 * Every colour is MEASURED, not chosen: the median pixel of the central 60%
 * of the swatch image at `source`. Where Pine Grove has a product page for an
 * option, the colour comes from that page's image; the visualizer's swatch is
 * used only for options with no product page (the board-and-batten colours,
 * the shakes, trim, lineals and the beige door). Two of the visualizer's own
 * swatches are wrong — it draws Hearthstone Brown as cream and Coastal Blue
 * the same as Bayou Blue — which is why the product pages win where both
 * exist.
 *
 * A screen is not a sample. The page says so, and NERTO keeps Georgia-Pacific's
 * physical samples at the yard.
 */

export type Tier = "standard" | "optional";

export type Swatch = {
  id: string;
  label: string;
  /** Measured from the image at `source`. */
  hex: string;
  /** The page the colour and the name were read from. */
  source: string;
};

export type SwatchGroup = {
  label: string;
  tier: Tier;
  /** One line under the group heading, from Pine Grove's own description. */
  note?: string;
  options: Swatch[];
};

const PG = "https://www.pinegrovehomes.com";
const VIS = `${PG}/interactive-exterior`;

const sw = (id: string, label: string, hex: string, source: string): Swatch => ({
  id,
  label,
  hex,
  source,
});

/* ------------------------------------------------------------------ *
 * Siding — Georgia-Pacific, per /siding-shutters
 * ------------------------------------------------------------------ */

export type SidingProfile = "dutch-lap-4" | "standard-lap-4";

export type SidingGroup = SwatchGroup & { profile: SidingProfile };

const siding = (slug: string) => `${PG}/exterior-siding/${slug}`;

export const SIDING: SidingGroup[] = [
  {
    label: "Standard — Oakside Dutch Lap 4",
    tier: "standard",
    profile: "dutch-lap-4",
    options: [
      sw("std-clay", "Clay", "#a9a58f", siding("siding-std-clay")),
      sw("std-flint", "Flint", "#a5a8a7", siding("siding-std-flint")),
      sw("std-gray", "Gray", "#ced0c9", siding("siding-std-gray")),
      sw("std-mist", "Mist", "#d6d1c3", siding("siding-std-mist")),
      sw("std-olive", "Olive", "#b5bba0", siding("siding-std-olive")),
      sw("std-tan", "Tan", "#c1bca3", siding("siding-std-tan")),
    ],
  },
  {
    label: "Premium I — Forest Ridge Standard Lap 4",
    tier: "optional",
    profile: "standard-lap-4",
    options: [
      sw("p1-white", "White", "#fffef8", siding("siding-std-white")),
      sw("p1-mist", "Mist", "#d6d1c3", siding("siding-opt-mist")),
      sw("p1-tan", "Tan", "#c1bca3", siding("siding-opt-tan")),
      sw("p1-gray", "Gray", "#ced0c9", siding("siding-opt-gray")),
      sw("p1-cream", "Cream", "#f5f2ce", siding("siding-opt-cream")),
    ],
  },
  {
    label: "Premium II — Forest Ridge Standard Lap 4",
    tier: "optional",
    profile: "standard-lap-4",
    options: [
      sw("p2-clay", "Clay", "#a9a58f", siding("siding-opt-clay")),
      sw("p2-flint", "Flint", "#a5a8a7", siding("siding-opt-flint")),
    ],
  },
  {
    label: "Premium III — Compass Standard Lap 4",
    tier: "optional",
    profile: "standard-lap-4",
    options: [
      sw("p3-sagebrook", "Sagebrook", "#7f897b", siding("siding-opt-sagebrook")),
      sw("p3-pewter", "Pewter", "#8a8d88", siding("siding-opt-pewter")),
      sw("p3-dublin", "Dublin", "#667267", siding("siding-opt-dublin")),
      sw("p3-shadow", "Shadow", "#524f44", siding("siding-opt-shadow")),
      sw("p3-brunswick", "Brunswick", "#3d4a51", siding("siding-opt-brunswick")),
      sw("p3-bayou-blue", "Bayou Blue", "#506e86", siding("siding-opt-bayou-blue")),
    ],
  },
  {
    label: "Premium IV — Compass Standard Lap 4",
    tier: "optional",
    profile: "standard-lap-4",
    options: [
      sw("p4-coastal-blue", "Coastal Blue", "#75787a", siding("siding-opt-coastal")),
      sw("p4-hearthstone", "Hearthstone Brown", "#796657", siding("siding-opt-hearthstone")),
      sw("p4-brownstone", "Brownstone", "#524c3f", siding("siding-opt-brownstone")),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Gable accents — the vinyl shakes and board-and-batten that come with
 * Pine Grove's exterior design packages (/porches). Not standard: a plain
 * gable is what a home ships with.
 * ------------------------------------------------------------------ */

export const SHAKES: SwatchGroup = {
  label: "Vinyl shakes",
  tier: "optional",
  options: [
    sw("shk-mist", "Mist", "#d8d2c4", VIS),
    sw("shk-white", "White", "#fffef9", VIS),
    sw("shk-eastern-grey", "Eastern Grey", "#8b8785", VIS),
  ],
};

export const BOARD_AND_BATTEN: SwatchGroup = {
  label: "Board & batten",
  tier: "optional",
  options: [
    sw("bb-mist", "Mist", "#d8d2c4", VIS),
    sw("bb-white", "White", "#fffef9", VIS),
    sw("bb-georgian-gray", "Georgian Gray", "#cbd0c9", VIS),
    sw("bb-island-pearl", "Island Pearl", "#f0ead6", VIS),
    sw("bb-sandy-tan", "Sandy Tan", "#c5bea2", VIS),
    sw("bb-spanish-olive", "Spanish Olive", "#bbc2aa", VIS),
    sw("bb-flint", "Flint", "#acaeb2", VIS),
    sw("bb-mountain-clay", "Mountain Clay", "#aeae9a", VIS),
    sw("bb-bayou", "Bayou", "#526e83", VIS),
    sw("bb-deep-brunswick", "Deep Brunswick", "#3d4b4f", VIS),
    sw("bb-old-dublin", "Old Dublin", "#6e786f", VIS),
    sw("bb-pewter", "Pewter", "#949594", VIS),
    sw("bb-sagebrook", "Sagebrook", "#8e988c", VIS),
    sw("bb-twilight-shadow", "Twilight Shadow", "#59534c", VIS),
    sw("bb-teak", "Teak", "#7c7463", VIS),
  ],
};

export type GableAccent = "none" | "shakes" | "board-and-batten";

/* ------------------------------------------------------------------ *
 * Trim, lineals, shutters
 * ------------------------------------------------------------------ */

export const TRIM: SwatchGroup = {
  label: "Trim package",
  tier: "standard",
  note: "Fascia, corner posts and gable rake.",
  options: [
    sw("trim-white", "White", "#fffef9", VIS),
    sw("trim-beige", "Beige", "#f1e8d5", VIS),
    sw("trim-black", "Black", "#151515", VIS),
  ],
};

export const LINEALS: SwatchGroup = {
  label: "Window & door lineals",
  tier: "optional",
  note: "3″ around windows, 5″ around doors.",
  options: [
    sw("lin-white", "White", "#fffef9", VIS),
    sw("lin-beige", "Beige", "#f1e8d5", VIS),
    sw("lin-black", "Black", "#151515", VIS),
  ],
};

const shutter = (slug: string) => `${PG}/exterior-siding/${slug}`;

export const SHUTTERS: SwatchGroup = {
  label: "15″ raised-panel shutters",
  tier: "standard",
  note: "Standard on the front-door side and the right gable end.",
  options: [
    sw("sht-black", "Black", "#1a1b1f", shutter("shutters-black")),
    sw("sht-chocolate", "Chocolate", "#3c302f", shutter("shutters-chocolate")),
    sw("sht-cranberry", "Cranberry", "#401817", shutter("shutters-cranberry")),
    sw("sht-gray", "Gray", "#474d52", shutter("shutters-gray")),
    sw("sht-pine", "Pine", "#30352e", shutter("shutters-pine")),
    sw("sht-royal", "Royal", "#2c3a45", shutter("shutters-royal")),
    sw("sht-sandstone", "Sandstone", "#7f796e", shutter("shutters-sandstone")),
    /* The product photograph of the white shutter is under-exposed and reads
       grey (#bec4c9). It is white vinyl, the same white as the trim, so it is
       drawn with the trim's measured white. */
    sw("sht-white", "White", "#fffef9", shutter("shutters-white")),
  ],
};

/* ------------------------------------------------------------------ *
 * Front door — Plastpro fiberglass, 3′0″ × 6′8″, per /doors-ext
 * ------------------------------------------------------------------ */

export type DoorStyle =
  | "6-panel"
  | "2-lite"
  | "9-lite"
  | "15-lite"
  | "full-glass"
  | "4-panel-sunburst"
  | "4-lite-4-panel"
  | "prairie"
  | "half-glass-round-top"
  | "2-panel-half-lite"
  | "three-quarter-lite"
  | "three-quarter-twin-lite"
  | "cottage-half-lite"
  | "8-panel-center-arch"
  | "craftsman"
  | "arch-lite"
  | "oval";

export type DoorOption = { id: DoorStyle; label: string; source: string };

const door = (slug: string) => `${PG}/exterior-doors/${slug}`;

export const DOOR_STYLES: { label: string; tier: Tier; options: DoorOption[] }[] = [
  {
    label: "Standard",
    tier: "standard",
    options: [{ id: "6-panel", label: "6-Panel", source: door("doors-6panel") }],
  },
  {
    label: "Premium I",
    tier: "optional",
    options: [
      { id: "9-lite", label: "9-Lite", source: door("doors-9lite") },
      { id: "15-lite", label: "15-Lite", source: door("doors-15lite") },
      { id: "full-glass", label: "Full Glass", source: door("doors-fullglass") },
      { id: "4-panel-sunburst", label: "4-Panel Sunburst", source: door("doors-sunburst") },
      { id: "4-lite-4-panel", label: "4-Lite, 4-Panel", source: door("doors-4lite4panel") },
      { id: "prairie", label: "Prairie ¾ Lite", source: door("doors-prairie") },
      { id: "half-glass-round-top", label: "Half-Glass Round Top", source: door("doors-halfglassroundtop") },
    ],
  },
  {
    label: "Premium II",
    tier: "optional",
    options: [
      { id: "2-panel-half-lite", label: "2-Panel Half Lite", source: door("doors-2panel-halflite") },
      { id: "three-quarter-lite", label: "¾ Panel ¾ Lite", source: door("doors-3-4-panel") },
      { id: "three-quarter-twin-lite", label: "¾ Four Panel, Twin Lite", source: door("doors-twin-lite") },
      { id: "cottage-half-lite", label: "Cottage Half Lite", source: door("doors-cottage") },
    ],
  },
  {
    label: "Premium III",
    tier: "optional",
    options: [
      { id: "8-panel-center-arch", label: "Eight Panel Center Arch", source: door("doors-eightpanel") },
      { id: "craftsman", label: "Craftsman", source: door("doors-craftsman") },
      { id: "arch-lite", label: "Arch Lite", source: door("doors-archlite") },
      { id: "oval", label: "Oval", source: door("doors-oval") },
    ],
  },
];

export const DOOR_COLOURS: SwatchGroup[] = [
  {
    label: "Standard",
    tier: "standard",
    options: [sw("door-white", "White", "#fffef9", VIS)],
  },
  {
    label: "Painted upgrade",
    tier: "optional",
    options: [
      sw("door-beige", "Beige", "#d8d2c4", VIS),
      sw("door-sandstone", "Sandstone", "#766e64", door("doors-sandstone")),
      sw("door-black", "Black", "#141517", door("doors-black")),
      sw("door-royal", "Royal", "#23303a", door("doors-royal")),
      sw("door-chocolate", "Chocolate", "#332826", door("doors-chocolate")),
      sw("door-cranberry", "Cranberry", "#371010", door("doors-cranberry")),
      sw("door-pine", "Pine", "#282d27", door("doors-pine")),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Roof — per /roof-shingles
 * ------------------------------------------------------------------ */

export const SHINGLES: SwatchGroup[] = [
  {
    label: "Standard — 25-year 3-tab",
    tier: "standard",
    /* Pine Grove does not publish the 3-tab's colour. This is the colour its
       own visualizer draws the roof, measured off its render; the page says
       the colour is confirmed when the home is ordered. */
    note: "Colour as Pine Grove's visualizer draws it — confirmed at order.",
    options: [sw("roof-3tab", "3-tab", "#5f5b58", VIS)],
  },
  {
    label: "Optional — architectural",
    tier: "optional",
    note: "With shingle-over ridge vent.",
    options: [sw("roof-driftwood", "Driftwood", "#4d574f", `${PG}/roof-shingles`)],
  },
];

/* ------------------------------------------------------------------ *
 * Lookups
 * ------------------------------------------------------------------ */

export const allSwatches = (groups: SwatchGroup[]) => groups.flatMap((g) => g.options);

export function findSwatch(groups: SwatchGroup[], id: string): Swatch | undefined {
  return allSwatches(groups).find((s) => s.id === id);
}

export function groupOf<G extends SwatchGroup>(groups: G[], id: string): G | undefined {
  return groups.find((g) => g.options.some((o) => o.id === id));
}

export function findDoor(id: string): (DoorOption & { tier: Tier; group: string }) | undefined {
  for (const g of DOOR_STYLES) {
    const o = g.options.find((x) => x.id === id);
    if (o) return { ...o, tier: g.tier, group: g.label };
  }
  return undefined;
}
