import { PINE_GROVE, PLEASANT_VALLEY } from "./guide.generated";
import type { OptionChoice } from "./options";
import type { Material } from "./types";

/**
 * What Atlantic Homes actually builds — the finishes a buyer can order on an
 * Atlantic home, as opposed to the colour ideas in `MATERIALS`.
 *
 * The source is Champion's Atlantic Homes "Décor Guide" ("Décor and options
 * as of February 2025"), sent to NERTO and passed on by Jonathan Henderson
 * in December 2026. The PDF is kept outside the repo. Every finish below is
 * on the guide under the name the guide gives it, and nothing else is. Each
 * swatch under `public/customizer/swatches/atlantic/` is cropped from the
 * guide's own page; `color` is that crop's median, the preview colour the
 * designer repaints with.
 *
 * The guide prints no prices, so there are none. It marks the "Upgrade"
 * siding colours and the upgraded carpet, and says that whether anything
 * else is an upgrade depends on the series — so `tag: "Upgrade"` is set
 * only where the guide sets it. None of the guide's finishes is marked
 * `photographed`: Atlantic does not say which finishes its photographs
 * show, so every photo's own finish reads "As photographed".
 *
 * Atlantic's Options Guide (the second PDF) is not read yet; the one
 * option is the guide's own "Interior wall accents" page.
 *
 * Pine Grove and Pleasant Valley come from NERTO's Decor & Options Guide
 * (December 2026, from pinegrovehomes.com and
 * pleasantvalleymodularhomes.com), read into `./guide.generated.ts` by
 * `scripts/import-decor-guide.py`: every finish and option there under the
 * guide's own name and picture, marked Standard, Optional, Premium or
 * Upgrade exactly as the guide marks it.
 */

export type FactoryFinish = {
  id: string;
  label: string;
  /** What it is: "Cabinets", "Laminate". */
  product?: string;
  tag?: string;
  /** The preview colour. */
  color?: string;
  /** The plant's swatch, as a path under `public/`. */
  swatch?: string;
  code?: string;
  /** The option sheet's price for this finish over the photographed one. */
  sheetPrice?: number;
  /** Filled in by `./options.ts` from `sheetPrice` when prices are shown. */
  price?: number;
  photographed?: boolean;
  /** An option ("group:choice") this finish only comes with. */
  implies?: string;
  /** Another finish ("material:id") it is sold with as a package. */
  goesWith?: string;
  /** Only on multi-section homes. */
  multiSectionOnly?: boolean;
  cladding?: "smart-panel" | "vinyl";
  /** For a cabinet finish: the door the guide pictures it as. */
  door?: { style: string; image: string };
  /** A limit the guide prints beside the finish ("Accent walls only"). */
  note?: string;
};

export type SheetChoice = OptionChoice & { sheetPrice?: number };

export type FactoryOption = {
  id: string;
  label: string;
  room: "exterior" | "kitchen" | "baths" | "rooms" | "site";
  multi: boolean;
  note?: string;
  choices: SheetChoice[];
};

export type FactoryLine = {
  /** "Atlantic Homes" — shown as "From the … décor guide". */
  name: string;
  sources: { label: string; url?: string; read: string }[];
  materials: Partial<Record<Material, { note?: string; finishes: FactoryFinish[]; photoOnly?: boolean }>>;
  /** Upgrades the line's option sheet lists, for the Options step. */
  options?: FactoryOption[];
};

const sw = (id: string) => `/customizer/swatches/atlantic/${id}.webp`;
const UP = "Upgrade";

export const ATLANTIC: FactoryLine = {
  name: "Atlantic Homes",
  sources: [{ label: "Atlantic Homes Décor Guide, from NERTO", read: "2025-02" }],
  materials: {
    siding: {
      note: "Vinyl Dutch lap. Board and batten or shake siding is optional on Clay, White and Shadow.",
      finishes: [
        { id: "pearl", label: "Pearl", product: "Vinyl Dutch lap siding", color: "#F0EADB", swatch: sw("siding-pearl") },
        { id: "white", label: "White", product: "Vinyl Dutch lap siding", color: "#F0F0F0", swatch: sw("siding-white") },
        { id: "cypress", label: "Cypress", product: "Vinyl Dutch lap siding", color: "#BBBB94", swatch: sw("siding-cypress") },
        { id: "clay", label: "Clay", product: "Vinyl Dutch lap siding", color: "#ADA495", swatch: sw("siding-clay") },
        { id: "flint", label: "Flint", product: "Vinyl Dutch lap siding", color: "#BEBCBD", swatch: sw("siding-flint") },
        { id: "bayou", label: "Bayou", product: "Vinyl Dutch lap siding", tag: UP, color: "#49637A", swatch: sw("siding-bayou") },
        { id: "palm", label: "Palm", product: "Vinyl Dutch lap siding", tag: UP, color: "#7C8E74", swatch: sw("siding-palm") },
        { id: "teak", label: "Teak", product: "Vinyl Dutch lap siding", tag: UP, color: "#958472", swatch: sw("siding-teak") },
        { id: "shadow", label: "Shadow", product: "Vinyl Dutch lap siding", tag: UP, color: "#6B6259", swatch: sw("siding-shadow") },
        { id: "hampton-red", label: "Hampton Red", product: "Vinyl Dutch lap siding", tag: UP, color: "#8C4033", swatch: sw("siding-hampton-red") },
      ],
    },
    shutters: {
      finishes: [
        { id: "white", label: "White", product: "Vinyl shutters", color: "#EEE8E8", swatch: sw("shutters-white") },
        { id: "clay", label: "Clay", product: "Vinyl shutters", color: "#B5A498", swatch: sw("shutters-clay") },
        { id: "gray", label: "Gray", product: "Vinyl shutters", color: "#5B5C60", swatch: sw("shutters-gray") },
        { id: "federal-brown", label: "Federal Brown", product: "Vinyl shutters", color: "#45342C", swatch: sw("shutters-federal-brown") },
        { id: "blue", label: "Blue", product: "Vinyl shutters", color: "#576371", swatch: sw("shutters-blue") },
        { id: "bordeaux", label: "Bordeaux", product: "Vinyl shutters", color: "#89373E", swatch: sw("shutters-bordeaux") },
        { id: "forest-green", label: "Forest Green", product: "Vinyl shutters", color: "#3A4D47", swatch: sw("shutters-forest-green") },
        { id: "black", label: "Black", product: "Vinyl shutters", color: "#2E2D32", swatch: sw("shutters-black") },
      ],
    },
    roof: {
      finishes: [
        { id: "black", label: "Black", product: "Roof shingles", color: "#3F3B3A", swatch: sw("roof-black") },
        { id: "weatherwood", label: "Weatherwood", product: "Roof shingles", color: "#655748", swatch: sw("roof-weatherwood") },
      ],
    },
    cabinets: {
      finishes: [
        { id: "hickory", label: "Hickory", product: "Cabinets", color: "#C8A77C", swatch: sw("cabinets-hickory") },
        { id: "hawthorne", label: "Hawthorne", product: "Cabinets", color: "#5B4D44", swatch: sw("cabinets-hawthorne") },
        { id: "ozark-shadow", label: "Ozark Shadow", product: "Cabinets", color: "#B1ADA6", swatch: sw("cabinets-ozark-shadow") },
        { id: "antelope", label: "Antelope", product: "Cabinets", color: "#A78866", swatch: sw("cabinets-antelope") },
        { id: "white", label: "White", product: "Cabinets", color: "#E7E7DF", swatch: sw("cabinets-white") },
      ],
    },
    counters: {
      finishes: [
        { id: "bello-romano", label: "Bello Romano", product: "Countertop", color: "#B9B1A9", swatch: sw("counters-bello-romano") },
        { id: "pietra-viva", label: "Pietra Viva", product: "Countertop", color: "#C9BAA7", swatch: sw("counters-pietra-viva") },
        { id: "amaretta-pine", label: "Amaretta Pine", product: "Countertop", color: "#958168", swatch: sw("counters-amaretta-pine") },
        { id: "continental-walnut", label: "Continental Walnut", product: "Countertop", color: "#593C28", swatch: sw("counters-continental-walnut") },
        { id: "terrena-soapstone", label: "Terrena Soapstone", product: "Countertop", color: "#776D6A", swatch: sw("counters-terrena-soapstone") },
        { id: "lakeshore", label: "Lakeshore", product: "Countertop", color: "#A59B8D", swatch: sw("counters-lakeshore") },
        { id: "aluma-marble", label: "Aluma Marble", product: "Countertop", color: "#E9E5E3", swatch: sw("counters-aluma-marble") },
      ],
    },
    backsplash: {
      finishes: [
        { id: "marron", label: "Marron", product: "6×12 tile backsplash", color: "#907056", swatch: sw("backsplash-marron") },
        { id: "gris", label: "Gris", product: "6×12 tile backsplash", color: "#A6A29D", swatch: sw("backsplash-gris") },
        { id: "blanco", label: "Blanco", product: "6×12 tile backsplash", color: "#E0DEDA", swatch: sw("backsplash-blanco") },
        { id: "azul", label: "Azul", product: "6×12 tile backsplash", color: "#5C636D", swatch: sw("backsplash-azul") },
        { id: "glossy-white", label: "Glossy White", product: "3×12 tile backsplash", color: "#E6E6E6", swatch: sw("backsplash-glossy-white") },
      ],
    },
    shower: {
      finishes: [
        { id: "dawn", label: "Dawn", product: "12×24 shower tile", color: "#D0C9BC", swatch: sw("shower-dawn") },
        { id: "calacatta-gold", label: "Calacatta Gold", product: "12×24 shower tile", color: "#F3F3F3", swatch: sw("shower-calacatta-gold") },
        { id: "noir", label: "Noir", product: "12×24 shower tile", color: "#4A4645", swatch: sw("shower-noir") },
      ],
    },
    carpet: {
      finishes: [
        { id: "forest-havanna", label: "Forest Havanna", product: "Carpet", tag: "Standard", color: "#9B8A79", swatch: sw("carpet-forest-havanna") },
        { id: "encore-terrain", label: "Encore Terrain", product: "Carpet", tag: UP, color: "#7C6B58", swatch: sw("carpet-encore-terrain") },
      ],
    },
    flooring: {
      note: "Wood-look linoleum. The guide names these by number.",
      finishes: [
        { id: "9632", label: "9632", product: "Linoleum", color: "#807666", swatch: sw("floor-9632") },
        { id: "9656", label: "9656", product: "Linoleum", color: "#937B5B", swatch: sw("floor-9656") },
        { id: "9662", label: "9662", product: "Linoleum", color: "#CECCC6", swatch: sw("floor-9662") },
        { id: "9675", label: "9675", product: "Linoleum", color: "#CCC5B7", swatch: sw("floor-9675") },
        { id: "9665", label: "9665", product: "Linoleum", color: "#837669", swatch: sw("floor-9665") },
      ],
    },
    walls: {
      note: "VOG wall coverings, throughout the home.",
      finishes: [
        { id: "eccentric-breeze", label: "Eccentric Breeze", product: "VOG wall covering", color: "#F1E7DD", swatch: sw("walls-eccentric-breeze") },
        { id: "jurupa-antique", label: "Jurupa Antique", product: "VOG wall covering", color: "#F5F0E3", swatch: sw("walls-jurupa-antique") },
        { id: "tanso-reef", label: "Tanso Reef", product: "VOG wall covering", color: "#F8EFE5", swatch: sw("walls-tanso-reef") },
        { id: "cordial-wheat", label: "Cordial Wheat", product: "VOG wall covering", color: "#E7DBCE", swatch: sw("walls-cordial-wheat") },
        { id: "cool-cedar", label: "Cool Cedar", product: "VOG wall covering", color: "#4C4A47", swatch: sw("walls-cool-cedar") },
        { id: "weathered-reef", label: "Weathered Reef", product: "VOG wall covering", color: "#F0E9E4", swatch: sw("walls-weathered-reef") },
        { id: "casper-cashmere", label: "Casper Cashmere", product: "VOG wall covering", color: "#DCD8CC", swatch: sw("walls-casper-cashmere") },
        { id: "galah-cream", label: "Galah Cream", product: "VOG wall covering", color: "#A8947C", swatch: sw("walls-galah-cream") },
      ],
    },
  },
  options: [
    {
      id: "accent-walls",
      label: "Interior wall accent",
      room: "rooms",
      multi: false,
      note: "Atlantic's interior wall accents, as its décor guide pictures them.",
      choices: [
        { id: "destin-white", label: "Destin White", image: "/customizer/swatches/atlantic/accent-destin-white.webp" },
        { id: "pine-lap", label: "Pine Lap", image: "/customizer/swatches/atlantic/accent-pine-lap.webp" },
        { id: "thompson", label: "Thompson", image: "/customizer/swatches/atlantic/accent-thompson.webp" },
        { id: "barnwood", label: "Barnwood", image: "/customizer/swatches/atlantic/accent-barnwood.webp" },
      ],
    },
  ],
};

/**
 * Pine Grove's guide lists its siding colours by lap profile and has no
 * line for the second siding on a two-tone home (the vertical siding above
 * the lap on the ZK-1100). Where a photograph cuts that siding out, it is
 * offered in the guide's own siding colours, each colour once at its
 * first (lowest) tier; on every
 * other home it is not asked at all (`photoOnly`).
 */
const PINE_GROVE_SITE: FactoryLine = {
  ...PINE_GROVE,
  materials: {
    ...PINE_GROVE.materials,
    accent: {
      photoOnly: true,
      note: "Pine Grove's siding colours, for the second siding on a two-tone home.",
      finishes: (PINE_GROVE.materials.siding?.finishes ?? []).filter((f, i, all) => all.findIndex((x) => x.label === f.label) === i).map((f) => ({
        ...f,
        id: `accent-${f.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        product: "Vinyl siding",
      })),
    },
  },
};

/** The décor guide behind each home that has one, by the manufacturer the catalogue records. */
const BY_BUILDER: Record<string, FactoryLine> = {
  "Atlantic Homes": ATLANTIC,
  "Pine Grove Homes": PINE_GROVE_SITE,
  "Pleasant Valley Homes": PLEASANT_VALLEY,
};

export function factoryLineFor(listing: { slug: string; builder?: string }): FactoryLine | undefined {
  return listing.builder ? BY_BUILDER[listing.builder] : undefined;
}
