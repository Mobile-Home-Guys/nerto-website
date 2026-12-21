/**
 * The kitchen customiser's options — Pine Grove's own, and nothing else.
 *
 * Names, and which selections are standard and which optional, are read from
 * Pine Grove's design pages: /cabinets, /c-top-backsplash, /flooring, /walls,
 * /appliances and /kitchen-fixtures. Where the Interactive Visualizer
 * (/interactive-kitchen) disagrees with those pages, the pages win: the
 * visualizer shows stainless appliances by default, offers a Kestrel White
 * paint the walls page does not list, and draws several swatches against the
 * wrong option.
 *
 * Every colour is MEASURED from the product image at `source`: `hex` is the
 * median pixel of the image's central 60%, and `low`/`high` are the means of
 * its darkest and lightest 15% — the range the drawing uses for grain, veining
 * and speckle. Cabinet colours are read from the door's frame and centre panel
 * only, not the white around it. Pine Grove publishes no prices, so none appear.
 *
 * A screen is not a sample, and a photograph of a laminate is not a laminate.
 * The page says so.
 */

import type { Tier } from "./exterior";

const PG = "https://www.pinegrovehomes.com";
const cab = (slug: string) => `${PG}/interior-cabinets/${slug}`;
const flr = (slug: string) => `${PG}/interior-flooring/${slug}`;
const wal = (slug: string) => `${PG}/interior-walls/${slug}`;

export type Material = {
  id: string;
  label: string;
  /** Median of the product image. */
  hex: string;
  /** Mean of the darkest 15% — grain, veins, speckle. */
  low: string;
  /** Mean of the lightest 15%. */
  high: string;
  source: string;
};

export type MaterialGroup<M extends Material = Material> = {
  label: string;
  tier: Tier;
  note?: string;
  options: M[];
};

const m = (id: string, label: string, hex: string, low: string, high: string, source: string): Material => ({
  id,
  label,
  hex,
  low,
  high,
  source,
});

/* ------------------------------------------------------------------ *
 * Cabinets — Blue Mountain Cabinet Works, per /cabinets
 * ------------------------------------------------------------------ */

/** Pine Grove's three door profiles. "PP5 Square Raised-Panel" is drawn as raised. */
export type DoorProfile = "flat" | "raised" | "shaker";

export type Cabinet = Material & { profile: DoorProfile; species: string; finish: string };

const c = (
  id: string,
  species: string,
  finish: string,
  profile: DoorProfile,
  profileName: string,
  tones: [string, string, string],
  slug: string,
): Cabinet => ({
  ...m(id, `${species} · ${finish} · ${profileName}`, ...tones, cab(slug)),
  species,
  finish,
  profile,
});

export const CABINETS: MaterialGroup<Cabinet>[] = [
  {
    label: "Standard",
    tier: "standard",
    options: [
      c("oak-natural-flat", "Red Oak", "Natural Stain", "flat", "Flat Panel Square", ["#b8805c", "#a76946", "#c79a79"], "red-oak-natural-stain-flat"),
      c("oak-salvaged-shaker", "Hard Oak", "Salvaged Oak Stain", "shaker", "5-Piece Shaker", ["#c8ab94", "#b7967a", "#d4b6a0"], "hard-oak-salvaged-oak-stain"),
    ],
  },
  {
    label: "Optional",
    tier: "optional",
    options: [
      c("oak-natural-raised", "Red Oak", "Natural Stain", "raised", "Raised Panel Square", ["#ba825c", "#a46741", "#c99874"], "red-oak-natural-stain-raised"),
      c("cappuccino-raised", "Hard Maple or Cherry", "Cappuccino Painted", "raised", "PP5 Square Raised-Panel", ["#cfc2b1", "#c5b7a5", "#d4c8b8"], "hard-maple-or-cherry-cappuccino-painted"),
      c("cappuccino-shaker", "Hard Maple or Cherry", "Cappuccino Painted", "shaker", "5-Piece Shaker", ["#d1c3ac", "#c8baa8", "#d4c8b0"], "hard-maple-or-cherry-cappuccino-shaker"),
      c("maple-bermuda-shaker", "Hard Maple", "Bermuda Stain", "shaker", "5-Piece Shaker", ["#ad8b72", "#936f59", "#b89780"], "hard-maple-bermuda-stain"),
      c("oak-truffle-shaker", "Red Oak", "Smoked Truffle Stain", "shaker", "5-Piece Shaker", ["#6f5b4c", "#5a483a", "#7e6c5d"], "red-oak-smoked-truffle-stain"),
      c("cityscape-raised", "Hard Maple or Cherry", "Cityscape Painted", "raised", "PP5 Square Raised-Panel", ["#575953", "#484a44", "#676a64"], "hard-maple-or-cherry-cityscape-painted"),
      c("ozark-shaker", "Hard Maple", "Ozark Gray Painted", "shaker", "5-Piece Shaker", ["#c2bdb9", "#b3afab", "#c6c3bf"], "hard-maple-ozark-gray-painted"),
      c("white-raised", "Hard Maple or Cherry", "White Painted", "raised", "PP5 Square Raised-Panel", ["#dfdbd9", "#d7d3d0", "#e2dedb"], "hard-maple-or-cherry-white-painted-raised"),
      c("white-shaker", "Hard Maple or Cherry", "White Painted", "shaker", "5-Piece Shaker", ["#dedddb", "#dad7d6", "#e1dedd"], "hard-maple-or-cherry-white-painted-shaker"),
      c("navy-shaker", "Soft Maple", "Westfield Navy Painted", "shaker", "5-Piece Shaker", ["#203155", "#0c2143", "#2a3a5e"], "soft-maple-navy"),
      c("sage-shaker", "Soft Maple", "Bordentown Sage Painted", "shaker", "5-Piece Shaker", ["#61797c", "#516769", "#6a7f84"], "soft-maple-sage"),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Hardware — Hardware Resources, per /cabinets
 *
 * Pine Grove lists every knob and pull separately. One choice here is one
 * line in one finish: its pull on the drawers, its knob on the doors. The
 * pull is drawn at its published length; Glendale publishes none.
 * ------------------------------------------------------------------ */

export type Hardware = {
  id: string;
  label: string;
  /** Centre-to-centre length in inches, where Pine Grove gives one. */
  pullLength?: number;
  pull: string;
  knob: string;
  source: string;
};

const MM = 1 / 25.4;
const hw = (id: string, label: string, pullLength: number | undefined, pull: string, knob: string, slug: string): Hardware => ({
  id,
  label,
  pullLength,
  pull,
  knob,
  source: cab(slug),
});

export const HARDWARE: { label: string; tier: Tier; note: string; options: Hardware[] }[] = [
  {
    label: "Standard — Essentials",
    tier: "standard",
    note: "3-inch Zachary pull and 1 1/16-inch knob.",
    options: [hw("zachary-pewter", "Zachary · Brushed Pewter", 3, "#5e5853", "#706a63", "cab-hw-essentials-knob")],
  },
  {
    label: "Optional — Jeffrey Alexander",
    tier: "optional",
    note: "Pulls drawn at their published length.",
    options: [
      hw("bordeaux-pewter", "Bordeaux · Brushed Pewter", 5, "#6c6864", "#79736c", "cab-hw-bordeaux-pull"),
      hw("dominique-nickel", "Dominique · Satin Nickel", 96 * MM, "#c1beb3", "#c5bfb4", "cab-hw-dominique-knob-nickel"),
      hw("dominique-bronze", "Dominique · Satin Bronze", 96 * MM, "#c1ad86", "#b59f7e", "cab-hw-dominique-knob-bronze"),
      hw("sedona-4", "Sedona · 4-inch pull", 4, "#cfc9c4", "#e2dfd8", "cab-hw-sedona-pull4"),
      hw("sedona-6", "Sedona · 6-inch pull", 6, "#c8c4be", "#e2dfd8", "cab-hw-sedona-pull6"),
      hw("glendale", "Glendale", undefined, "#66615e", "#9d9490", "cab-hw-glendale-pull"),
      hw("sullivan-pewter", "Sullivan · Brushed Pewter", 96 * MM, "#5c544f", "#59544f", "cab-hw-sullivan-pull"),
      hw("richard-nickel", "Richard · Satin Nickel", 128 * MM, "#c1b8ae", "#b4aca1", "cab-hw-richard-pull-sn"),
      hw("richard-bronze", "Richard · Satin Bronze", 128 * MM, "#c3a279", "#b99c7e", "cab-hw-richard-pull-bronze"),
      hw("richard-black", "Richard · Matte Black", 128 * MM, "#3c3a3b", "#393837", "cab-hw-richard-pull-black"),
      hw("walker-nickel", "Walker · Satin Nickel", 128 * MM, "#c1b7ad", "#c7bdb3", "cab-hw-walker-pull-nickel"),
      hw("walker-bronze", "Walker · Satin Bronze", 128 * MM, "#bd976c", "#c3a179", "cab-hw-walker-pull-bronze"),
      hw("walker-black", "Walker · Matte Black", 128 * MM, "#3e3c3d", "#434041", "cab-hw-walker-pull-black"),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Countertops — per /c-top-backsplash
 * ------------------------------------------------------------------ */

/** How the drawing textures a surface: flecks, veins, or neither. */
export type Figure = "speckle" | "vein" | "plain";

export type Countertop = Material & { kind: "laminate" | "solid-surface"; figure: Figure };

const ct = (
  id: string,
  label: string,
  kind: Countertop["kind"],
  figure: Figure,
  tones: [string, string, string],
  slug: string,
): Countertop => ({ ...m(id, label, ...tones, cab(slug)), kind, figure });

export const COUNTERTOPS: MaterialGroup<Countertop>[] = [
  {
    label: "Standard laminate",
    tier: "standard",
    note: "Formica and Wilsonart, with a 4-inch laminate backsplash.",
    options: [
      ct("autumn-carnival", "Wilsonart Autumn Carnival", "laminate", "speckle", ["#a8967f", "#816e58", "#cbbba6"], "countertop-autumn"),
      ct("star-dune", "Formica Star Dune", "laminate", "speckle", ["#bab3a3", "#83796a", "#cdc8b8"], "countertop-stardune"),
      ct("white-ice", "Formica White Ice Granite", "laminate", "speckle", ["#ced3ce", "#929792", "#e0e6e2"], "countertop-whiteice"),
      ct("jamocha", "Formica Jamocha Granite", "laminate", "speckle", ["#786f63", "#48413b", "#a79e8e"], "countertop-jamocha"),
      ct("desert-springs", "Wilsonart Desert Springs", "laminate", "speckle", ["#998676", "#6e5c53", "#c4b3a3"], "countertop-desert-springs"),
      ct("oiled-soapstone", "Wilsonart Oiled Soapstone", "laminate", "vein", ["#444044", "#3c393d", "#4c484c"], "countertop-oiled-soapstone"),
      ct("carrara-bianco", "Formica Carrara Bianco", "laminate", "vein", ["#e0dcd3", "#c5c0b7", "#ece9df"], "countertop-carrara-bianco"),
    ],
  },
  {
    label: "Optional laminate",
    tier: "optional",
    options: [
      ct("cafe-di-pesco", "Wilsonart Cafe di Pesco", "laminate", "speckle", ["#877d70", "#6b6357", "#a89d8c"], "countertop-cafedipesco"),
      ct("spring-carnival", "Wilsonart Spring Carnival", "laminate", "speckle", ["#d1c9b6", "#b3ab98", "#ebe4d2"], "countertop-springcarnival"),
      ct("calcutta-marble", "Wilsonart Calcutta Marble", "laminate", "vein", ["#e1e1dd", "#c3c3be", "#e4e5e0"], "countertop-calcutta-marble"),
      ct("cipolinno-bianco", "Wilsonart Cipolinno Bianco", "laminate", "vein", ["#c9bcb0", "#a29284", "#e2d9cf"], "countertop-cipolinno"),
      ct("drama-marble", "Wilsonart Drama Marble", "laminate", "vein", ["#d9d9d3", "#c4c3bb", "#e6e8e3"], "countertop-dramamarble"),
      ct("fantasy-marble", "Formica Fantasy Marble", "laminate", "vein", ["#b6b8b3", "#989a95", "#ced0cb"], "countertop-fantasymarble"),
      ct("sahara-noir", "Formica Sahara Noir", "laminate", "vein", ["#100d0d", "#0b0807", "#38322c"], "countertop-saharanoir"),
      ct("fractured-marble", "Formica Fractured Marble", "laminate", "vein", ["#e0e2d3", "#c8c9bb", "#e4e6d9"], "countertop-fractured-marble"),
    ],
  },
  {
    label: "Wilsonart solid surface — Colour Group I",
    tier: "optional",
    note: "Installed at the plant, corners rounded, with a matching backsplash.",
    options: [
      ct("ss-powder-white", "Powder White (9230SS)", "solid-surface", "plain", ["#eceae6", "#e4e2de", "#efeeea"], "ctop-ss-powderwhite"),
      ct("ss-pearl-mirage", "Pearl Mirage (9199MG)", "solid-surface", "speckle", ["#ece6da", "#dfd9cd", "#fcf7eb"], "ctop-ss-pearlmirage"),
      ct("ss-cashmere-mirage", "Cashmere Mirage (9135MG)", "solid-surface", "speckle", ["#d4ceba", "#c2bca7", "#e1dac6"], "ctop-ss-cashmere"),
      ct("ss-steel-grey-tempest", "Steel Grey Tempest (9194TM)", "solid-surface", "speckle", ["#bebdc3", "#98979c", "#d3d3d8"], "ctop-ss-steelgreytempest"),
      ct("ss-luminous-white", "Luminous White (9221SP)", "solid-surface", "plain", ["#f6f6f6", "#f6f6f6", "#f7f7f7"], "ctop-ss-lum-white"),
      ct("ss-midnight-melange", "Midnight Melange (9091ML)", "solid-surface", "speckle", ["#3f3e3a", "#201e1a", "#6d6c68"], "ctop-ss-midnight"),
    ],
  },
  {
    label: "Wilsonart solid surface — Colour Group II",
    tier: "optional",
    note: "Installed at the plant, corners rounded, with a matching backsplash.",
    options: [
      ct("ss-grey-beola", "Grey Beola (9218CM)", "solid-surface", "speckle", ["#c2c3c0", "#a0a19f", "#d7d7d5"], "ctop-ss-greybeola"),
      ct("ss-angel-falls", "Angel Falls (9223SS)", "solid-surface", "vein", ["#dedcd0", "#cbcabd", "#e8e6da"], "ctop-ss-angelfalls"),
      ct("ss-iron-falls", "Iron Falls (9238SS)", "solid-surface", "vein", ["#bcaf9f", "#a89887", "#c6bcac"], "ctop-ss-ironfalls"),
      ct("ss-pebble", "Pebble (9036EA)", "solid-surface", "speckle", ["#dfcfbb", "#c3b4a1", "#f4e7d6"], "ctop-ss-pebble"),
      ct("ss-monte-amiata", "Monte Amiata (9911SS)", "solid-surface", "vein", ["#ecedea", "#e4e4e1", "#ecedea"], "ctop-ss-amiata"),
      ct("ss-carrara-royale", "Carrara Royale (9915SS)", "solid-surface", "vein", ["#faf8ef", "#f3f1e9", "#faf8ef"], "ctop-ss-carrara-royale"),
      ct("ss-calacatta-perlato", "Calacatta Perlato (9913SS)", "solid-surface", "vein", ["#fefdf9", "#fbfaf3", "#fefdf9"], "ctop-ss-calacatta-perlato"),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Backsplash — per /c-top-backsplash
 *
 * Standard is the 4-inch splash in the countertop's own material. Tile is
 * optional and hand-laid. Only the tile sizes Pine Grove publishes are
 * drawn as a pattern; a mosaic or a full-wall sheet whose pattern is not
 * given is drawn as its measured colour, and the page says so.
 * ------------------------------------------------------------------ */

export type TileLayout =
  | { kind: "running-bond"; w: number; h: number }
  | { kind: "sheet" };

export type Tile = Material & { layout: TileLayout };

const tile = (id: string, label: string, layout: TileLayout, tones: [string, string, string], slug: string): Tile => ({
  ...m(id, label, ...tones, cab(slug)),
  layout,
});

export const BACKSPLASH_STANDARD = { id: "splash-4", label: "4-inch backsplash, matching the countertop" } as const;

export const TILES: MaterialGroup<Tile>[] = [
  {
    label: "Optional ceramic tile",
    tier: "optional",
    note: "Hand-laid. Pick a grout with it.",
    options: [
      tile("catch-ice", "Emser Catch 4×16 · Ice", { kind: "running-bond", w: 16, h: 4 }, ["#f2f3ee", "#ecede8", "#f5f5f0"], "catch-ice"),
      tile("catch-fawn", "Emser Catch 4×16 · Fawn", { kind: "running-bond", w: 16, h: 4 }, ["#b4b1a7", "#b4b1a7", "#b5b2a8"], "catch-dawn"),
      tile("catch-silicon", "Emser Catch 4×16 · Silicon", { kind: "running-bond", w: 16, h: 4 }, ["#787c7f", "#777b7e", "#787c7f"], "catch-silicon"),
      tile("rittenhouse-white", "Daltile Rittenhouse Square 3×6 · Arctic White", { kind: "running-bond", w: 6, h: 3 }, ["#e4e4e4", "#d4d4d4", "#f3f3f3"], "backsplash-rittenhouse"),
      tile("kinetic-white", "Emser Kinetic full wall · White", { kind: "sheet" }, ["#f9fffa", "#d1d6d5", "#ffffff"], "kinetic-white"),
      tile("kinetic-gray", "Emser Kinetic full wall · Gray", { kind: "sheet" }, ["#98a39f", "#707a76", "#ffffff"], "kinetic-gray"),
      tile("kinetic-blue", "Emser Kinetic full wall · Blue", { kind: "sheet" }, ["#3a4954", "#272c39", "#fcfcfc"], "kinetic-blue"),
      tile("elegan-calacata", "Emser Elegan full wall · Calacata", { kind: "sheet" }, ["#dadfdd", "#a3a6a4", "#f7f9f8"], "calacata"),
      tile("la-vie-white", "Emser La Vie mosaic · White", { kind: "sheet" }, ["#d3d7d5", "#8f9192", "#f4f6f4"], "la-vie-white"),
      tile("la-vie-gray", "Emser La Vie mosaic · Gray", { kind: "sheet" }, ["#a1a49d", "#2a3136", "#d7dad6"], "la-vie-gray"),
      tile("infinity-white", "Emser Infinity mosaic · White", { kind: "sheet" }, ["#dee5e3", "#bdc3c0", "#ecf3f3"], "infinity-white"),
      tile("infinity-era", "Emser Infinity mosaic · Era", { kind: "sheet" }, ["#9ea6a8", "#383630", "#c8d1d1"], "infinity-era"),
      tile("infinity-aeon", "Emser Infinity mosaic · Aeon", { kind: "sheet" }, ["#c0bfb4", "#9c9891", "#e1e9e5"], "infinity-aeon"),
      tile("newtro-white", "Emser Newtro mosaic · White", { kind: "sheet" }, ["#e9e7dd", "#9c988f", "#f5f5ee"], "newtro-white"),
      tile("newtro-ivory", "Emser Newtro mosaic · Ivory", { kind: "sheet" }, ["#bca88a", "#7a6b54", "#d3cbb9"], "newtro-ivory"),
      tile("newtro-silver", "Emser Newtro mosaic · Silver", { kind: "sheet" }, ["#9b9b98", "#5e5e5e", "#babbb6"], "newtro-silver"),
      tile("presario-white", "American Olean Presario · Lumen White", { kind: "sheet" }, ["#e5e3dc", "#c5c2b9", "#efeee9"], "backsplash-presario"),
    ],
  },
];

export const GROUT: Material[] = [
  m("bone", "Bone", "#d2c8b4", "#d2c8b4", "#d2c8b4", cab("bone")),
  m("bright-white", "Bright White", "#ebe8df", "#ebe8df", "#ebe8df", cab("bright-white")),
  m("delorean-gray", "Delorean Gray", "#9b9897", "#9b9897", "#9b9897", cab("delorean-gray")),
];

/* ------------------------------------------------------------------ *
 * Flooring — per /flooring. Vinyl is standard in the kitchen.
 * ------------------------------------------------------------------ */

export type FloorLayout =
  | { kind: "sheet" }
  | { kind: "plank"; w: number; l: number }
  | { kind: "tile"; w: number; l: number };

export type Floor = Material & { layout: FloorLayout };

const fl = (id: string, label: string, layout: FloorLayout, tones: [string, string, string], slug: string): Floor => ({
  ...m(id, label, ...tones, flr(slug)),
  layout,
});

const SHEET: FloorLayout = { kind: "sheet" };
const CYRUS: FloorLayout = { kind: "plank", w: 9, l: 60 };
const TILE_12x24: FloorLayout = { kind: "tile", w: 12, l: 24 };

export const FLOORS: MaterialGroup<Floor>[] = [
  {
    label: "Standard floor vinyl",
    tier: "standard",
    note: "Standard in the foyer, kitchen, utility room and baths.",
    options: [
      fl("vinyl-9626", "Congoleum 9626", SHEET, ["#a7a295", "#959083", "#bab4a7"], "flooring-vinyl-9626"),
      fl("vinyl-df9570", "Congoleum DF9570", SHEET, ["#e1dbd2", "#d3cbc2", "#ebe6dd"], "flooring-vinyl-9570"),
    ],
  },
  {
    label: "Optional floor vinyl",
    tier: "optional",
    options: [
      fl("vinyl-lx277", "Congoleum LX-277", SHEET, ["#847767", "#655646", "#a59b8c"], "flooring-vinyl-lx277"),
      fl("vinyl-lx310", "Congoleum LX-310", SHEET, ["#73614a", "#5b4833", "#8b7962"], "flooring-vinyl-lx310"),
      fl("vinyl-lx360", "Congoleum LX-360", SHEET, ["#bdb3a3", "#a99e8d", "#d1c8b8"], "flooring-vinyl-lx360"),
      fl("vinyl-967m", "Beauflor 967M", SHEET, ["#a59b8b", "#938877", "#b8b0a0"], "flooring-vinyl-967m"),
      fl("vinyl-289m", "Beauflor 289M", SHEET, ["#bbb4a0", "#9e9685", "#d1cab6"], "flooring-vinyl-289m"),
      fl("vinyl-609m", "Beauflor 609M", SHEET, ["#b7ab93", "#968872", "#cfc6b1"], "flooring-vinyl-609m"),
      fl("vinyl-963m", "Beauflor 963M (limited availability)", SHEET, ["#6a5543", "#5a4635", "#7d6755"], "flooring-vinyl-963m"),
    ],
  },
  {
    label: "Optional luxury vinyl plank — Cyrus",
    tier: "optional",
    note: "9 × 60-inch planks.",
    options: [
      fl("lvt-akadia", "Cyrus Akadia", CYRUS, ["#cbb9a1", "#ab9880", "#dacab4"], "flooring-lvl-akadia"),
      fl("lvt-fauna", "Cyrus Fauna", CYRUS, ["#977b65", "#725a48", "#a98d76"], "flooring-lvl-fauna"),
      fl("lvt-mezcla", "Cyrus Mezcla", CYRUS, ["#908a84", "#6e6963", "#a7a29c"], "flooring-lvl-mezcla"),
      fl("lvt-ryder", "Cyrus Ryder", CYRUS, ["#a08b78", "#7f6c59", "#b09c88"], "flooring-lvl-ryder"),
      fl("lvt-boswell", "Cyrus Boswell", CYRUS, ["#827f7a", "#4e4b46", "#b3b2ac"], "flooring-lvl-boswell"),
    ],
  },
  {
    label: "Optional LVT — Beauflor Parkway Pro",
    tier: "optional",
    note: "Plank size not published; drawn as its colour.",
    options: [
      fl("pro-sandstone", "Beauflor Sandstone", SHEET, ["#e1d7cc", "#d8cec0", "#eae0d6"], "flooring-lvl-sandstone"),
      fl("pro-arctic", "Beauflor Arctic", SHEET, ["#f6f6f5", "#e2e2e0", "#fbfbfb"], "flooring-lvl-arctic"),
    ],
  },
  {
    label: "Optional ceramic tile",
    tier: "optional",
    note: "12 × 24-inch, matte.",
    options: [
      fl("nobleza-astorga", "Emser Nobleza · Astorga", TILE_12x24, ["#f0f5f4", "#e1e5e3", "#f3f7f6"], "nobleza-astorga-floor"),
      fl("nobleza-lugo", "Emser Nobleza · Lugo", TILE_12x24, ["#f8f9f4", "#e8e7e0", "#fbfbf6"], "nobleza-lugo-floor"),
      fl("potenza-dove", "Emser Potenza · Dove", TILE_12x24, ["#aea9a0", "#a49f96", "#b8b3ab"], "potenza-floor-dove"),
      fl("potenza-fawn", "Emser Potenza · Fawn", TILE_12x24, ["#dac6a5", "#cdb995", "#e5d2b2"], "potenza-floor-fawn"),
      fl("potenza-ivory", "Emser Potenza · Ivory", TILE_12x24, ["#f5efe0", "#eee8d7", "#f9f4e5"], "potenza-floor-ivory"),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Walls — per /walls
 *
 * Vinyl-on-gypsum is standard. The Regular Four Room drywall package covers
 * the living room, hall, master bedroom and dining room — NOT the kitchen —
 * so a painted kitchen is an added drywall room, or the Developer package
 * (28-foot-wide homes, drywall throughout). Drywall comes primed white;
 * paint is optional. Homburg Gray is sold for accent walls only and is left
 * out of a whole kitchen wall.
 * ------------------------------------------------------------------ */

export type Wall = Material & { finish: "vinyl" | "drywall" };

const wl = (id: string, label: string, finish: Wall["finish"], tones: [string, string, string], source: string): Wall => ({
  ...m(id, label, ...tones, source),
  finish,
});

export const WALLS: MaterialGroup<Wall>[] = [
  {
    label: "Standard vinyl-on-gypsum",
    tier: "standard",
    options: [
      wl("vinyl-urban-stripe-vanilla", "Urban Stripe Vanilla", "vinyl", ["#f2ede2", "#e8e3d7", "#f9f5eb"], wal("vinyl-urbanstripevanilla")),
      wl("vinyl-lennon-oyster", "Lennon Oyster", "vinyl", ["#f6f5ed", "#eae9e1", "#fdfcf5"], wal("vinyl-lennonoyster")),
    ],
  },
  {
    label: "Finished drywall — optional in the kitchen",
    tier: "optional",
    note: "Primed white is standard with drywall. Sherwin-Williams colours are optional.",
    options: [
      /* Pine Grove shows no swatch for primer; drawn as a neutral white. */
      wl("drywall-primed", "Primed white", "drywall", ["#f3f2ee", "#f3f2ee", "#f3f2ee"], `${PG}/walls`),
      wl("paint-accessible-beige", "Sherwin-Williams Accessible Beige", "drywall", ["#d3c8b6", "#d3c8b6", "#d3c8b6"], wal("paint-accessible-beige")),
      wl("paint-kilim-beige", "Sherwin-Williams Kilim Beige", "drywall", ["#dbc5aa", "#dbc5aa", "#dbc5aa"], wal("paint-kilimbeige")),
      wl("paint-mindful-gray", "Sherwin-Williams Mindful Gray", "drywall", ["#bdb7ac", "#bdb7ac", "#bdb7ac"], wal("paint-mindfulgray")),
      wl("paint-oyster-bay", "Sherwin-Williams Oyster Bay", "drywall", ["#acb4a8", "#acb4a8", "#acb4a8"], wal("paint-oysterbay")),
      wl("paint-rainwashed", "Sherwin-Williams Rainwashed", "drywall", ["#bfcec5", "#bfcec5", "#bfcec5"], wal("paint-rainwashed")),
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Appliances — Whirlpool, per /appliances
 *
 * Standard: 18 cu ft top-freezer refrigerator and a freestanding gas range,
 * in white. Black and stainless come only in the optional packages, which
 * also change the models; the drawing keeps the standard pair and changes
 * only the finish. The finishes are rendered, not measured: Pine Grove
 * publishes no appliance swatch.
 * ------------------------------------------------------------------ */

export type ApplianceFinish = { id: "white" | "black" | "stainless"; label: string; tier: Tier; note: string };

export const APPLIANCES: ApplianceFinish[] = [
  { id: "white", label: "White", tier: "standard", note: "The standard Whirlpool pair." },
  { id: "black", label: "Black", tier: "optional", note: "Premium Plus, Select, Select Plus and Hearth Wall packages." },
  { id: "stainless", label: "Stainless steel", tier: "optional", note: "Premium Plus, Select, Select Plus, Optimum, Optimum Plus and Hearth Wall packages." },
];

/* ------------------------------------------------------------------ *
 * Lookup
 * ------------------------------------------------------------------ */

export function findIn<M extends { id: string }>(groups: { tier: Tier; label: string; options: M[] }[], id: string) {
  for (const g of groups) {
    const o = g.options.find((x) => x.id === id);
    if (o) return { ...o, tier: g.tier, group: g.label };
  }
  return undefined;
}
