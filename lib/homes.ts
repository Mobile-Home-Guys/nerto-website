import { floorPlans, type FloorPlan } from "./floor-plans";
import { catalogue } from "./catalogue.generated";
import { inventory } from "./inventory.generated";
import type { InventoryListing } from "./inventory";
import { modelGalleries } from "./model-galleries";
import { pineGroveTours, planNotes, planPdfUrl } from "./pine-grove";

export type ListingStatus =
  | "available"
  | "to-order"
  | "pending"
  | "sold"
  | "coming-soon";
export type Sections = "single" | "double" | "triple";

/**
 * How the home is built and inspected, which is a different question from how
 * wide it is.
 *
 * `manufactured` is HUD-code — built to the federal standard, titled and
 * financed as such. `modular` is built to the same state and local building
 * code as a site-built house, inspected by the state, and appraised and
 * titled as real property. NERTO retails both: Pine Grove builds the
 * manufactured homes, Pleasant Valley the modulars.
 *
 * This drives its own bucket in the size categories below — "Mods" — because
 * a buyer shopping for a modular is not shopping by width at all.
 */
export type Construction = "manufactured" | "modular";

export type ArchStyle =
  | "farmhouse"
  | "craftsman"
  | "modern"
  | "coastal"
  | "lodge"
  | "ranch";
export type SceneKind =
  | "exterior"
  | "living"
  | "kitchen"
  | "bedroom"
  | "bath"
  | "porch";

export type Scene = {
  kind: SceneKind;
  caption: string;
  /**
   * This scene's own photograph. Absent, the photo desk's `<slug>/<kind>` is
   * used, which is one per kind; set, a home can show several of one room.
   */
  photo?: string;
  /** An upright photograph: the gallery shows it whole instead of cropping. */
  tall?: boolean;
};

export type FeatureGroup = { group: string; items: string[] };

/**
 * A home in the catalogue.
 *
 * Required fields are the ones a listing cannot mean anything without. The
 * rest are optional because real inventory arrives incomplete: a
 * manufacturer's spec sheet may carry dimensions but no price, an imported
 * feed may carry photographs but no floor plan. Every field below that can
 * be absent is absent from the UI too — nothing is faked to fill a slot,
 * and nothing renders as a blank or a zero.
 */
export type Listing = {
  slug: string;
  name: string;
  beds: number;
  baths: number;
  sqft: number;
  status: ListingStatus;
  scenes: Scene[];

  /** Who builds it — "Pine Grove Homes", "Pleasant Valley Homes", "Atlantic Homes". */
  builder?: string;
  /** HUD-code or state-code. Drives the "Mods" bucket. */
  construction?: Construction;
  /** Product line, e.g. "NETR". Free text — the facet list derives from it. */
  series?: string;
  /** Manufacturer's model code. */
  model?: string;
  /**
   * Champion's newer plan numbers for this same floor plan, as NERTO's team
   * and Champion's dealer paperwork write them (e.g. `2864H32047`). Atlantic
   * still publishes several plans under their older codes, so without these a
   * search for the number on NERTO's list finds nothing.
   */
  planCodes?: string[];
  /** Absent means the home is priced on enquiry; the UI says so. */
  price?: number;
  /** Optional pre-discount price; renders as a strikethrough. */
  wasPrice?: number;
  sections?: Sections;
  /** Nominal transport dimensions in feet, e.g. 28 × 60. */
  widthFt?: number;
  lengthFt?: number;
  /**
   * The manufacturer's own dimension string, e.g. `26'8" × 52'`. Box
   * dimensions run a few inches under the nominal width everyone says out
   * loud — a 26'8" home is a 27-wide — so both are kept: this one is what the
   * spec strip shows, `widthFt` is what the filters count.
   */
  dimensions?: string;
  year?: number;
  communitySlug?: string;
  style?: ArchStyle;
  tagline?: string;
  story?: string[];
  highlights?: string[];
  features?: FeatureGroup[];
  planId?: keyof typeof floorPlans;
  /**
   * The manufacturer's floor-plan DRAWING, as an image under `public/`. It is
   * a drawing and is labelled as one wherever it renders — it is never shown
   * as a photograph and never fills a photograph's slot.
   */
  planImage?: string;
  /** HERS index — lower is better. A new stick-built home scores ~100. */
  hers?: number;
  featured?: boolean;
  /**
   * Standing on the lot on River Road, skirted and open to walk through.
   * Everything else in the catalogue is a plan NERTO orders in, which is a
   * different promise and gets a different badge.
   */
  onLot?: boolean;
  /** Days the listing has been on market, used for the "new" badge. */
  daysListed?: number;
  /** Matterport walkthrough. */
  tourUrl?: string;
  /** Further walkthroughs of the same plan, usually an earlier model home. */
  moreTours?: string[];
  /** The manufacturer's printable floor plan. */
  planPdf?: string;
  /** What the manufacturer adds under the size, e.g. an optional porch. */
  planNote?: string;
  /** Where this listing was imported from, for re-checking against source. */
  sourceUrl?: string;
};

/**
 * What the importer is allowed to write: the manufacturer's published facts
 * and nothing else. Lot state — status, what is featured, what is standing on
 * River Road — is decided by NERTO, lives in `lotState` below, and is applied
 * over the generated file so re-running the import never overwrites it.
 */
export type CatalogueEntry = Omit<Listing, "status">;

/* ------------------------------------------------------------------ *
 * The catalogue
 *
 * Every plan NERTO retails, imported from the three manufacturers it buys
 * from, in `lib/catalogue.generated.ts`:
 *
 *   Pine Grove Homes — HUD-code manufactured homes, single-section through
 *   double-section, plus the multi-family duplexes. The NETR line is the
 *   northern-states specification, which is the one that matters in Maine.
 *
 *   Pleasant Valley Homes — state-code modulars. NERTO does not stock these:
 *   every one is built to order, which is why they all carry `to-order`
 *   below. The Lake Series is excluded on NERTO's instruction and is not in
 *   the generated file at all.
 *
 *   Atlantic Homes (Claysburg, PA), a Champion Homes brand — HUD-code
 *   single- and double-sections, plus six modulars (the Catena and the five
 *   Innovative plans), which land under Mods. Read from Champion's own model
 *   pages; dimensions, drawings and photographs checked by eye in the
 *   importer's `ATLANTIC_CHECKED`.
 *
 * Do not edit the generated file. Re-import it with:
 *
 *   node scripts/import-manufacturers.mjs homes
 *
 * No prices: none of the manufacturers publishes one, and a dealer quotes on
 * options, delivery distance and site work, so the site says "call for
 * pricing" everywhere a price would go.
 * ------------------------------------------------------------------ */

/**
 * What is actually standing on River Road, and what NERTO wants surfaced.
 *
 * This is the one hand-maintained half of the catalogue, and the only place
 * lot state is written. Anything not named here is a plan NERTO orders in,
 * and defaults to `to-order` — "Available to order" — below.
 *
 * Keys are slugs in the generated catalogue. A key that matches no plan is
 * caught by `npm run lint` (see `scripts/check-data.mjs`), so a model code
 * that changes upstream fails loudly instead of silently dropping a home off
 * the lot.
 */
const lotState: Record<string, Partial<Listing>> = {
  /* The five homes open to walk through on the lot. */
  "netr-g-624": { status: "available", onLot: true, featured: true },
  "netr-g-618": { status: "available", onLot: true, featured: true },
  "g-489": { status: "available", onLot: true, featured: true },
  "g-3154": { status: "available", onLot: true, featured: true },
  "g-3555": { status: "available", onLot: true, featured: true },
};

/**
 * NERTO's 3D walkthroughs, keyed by the slug of the plan the tour is of. The
 * ones Pine Grove publishes are in `lib/pine-grove.ts` and follow these.
 *
 * Separate from `lotState` because it answers a different question. A tour is
 * not lot state: most of these are plans NERTO can order rather than houses
 * standing on River Road, and a tour filmed in one of those is a walkthrough
 * of the plan, not a claim that the house is here to visit. Keeping the two
 * apart means adding a tour never accidentally says a home is on the lot.
 *
 * Like `lotState`, keys are slugs in the generated catalogue and a key that
 * matches no plan fails `npm run lint` (see `scripts/check-data.mjs`).
 */
const tours: Record<string, string> = {
  "netr-g-3655": "https://my.matterport.com/show/?m=7ZFKGKTyGc2",
  knox: "https://my.matterport.com/show/?m=5221mGYjwCz",
  "gh-2017": "https://my.matterport.com/show/?m=swdorJ7jSZp",
  "g-487": "https://my.matterport.com/show/?m=wBBpn3sMroC",
  "netr-g-3461": "https://my.matterport.com/show/?m=Ydjo6ZxMcL3",
  "g-200": "https://my.matterport.com/show/?m=T6h1Zv3hgHu",
  "g-3564": "https://my.matterport.com/show/?m=QntPxjq1Xvv",
  /* Filmed with the porch on, which is an option rather than part of the
     plan — the drawing below the tour is the plan as Pine Grove publishes
     it. This is also the one home here that is standing on the lot. */
  "netr-g-3157": "https://my.matterport.com/models/p7X7JuDjFBf",
  "gh-210": "https://my.matterport.com/models/yUcaXGHWjbx",
  "netr-g-3162": "https://my.matterport.com/models/x65XaJZTA83",
};

/**
 * Champion's newer plan numbers, keyed by the slug of the Atlantic plan that
 * publishes them.
 *
 * Atlantic still lists some Essentials plans under their older codes, but
 * each of these pages carries Champion's drawings under the newer number:
 * A26402's are 2860–2872H32047, F25401's include 1460H31030 and 1466H31030,
 * A27601's is 2876H42243 and F26628's is 1466H22031. NERTO's team orders by
 * the newer number (Dec 2026 list from Jordan), so these make the listing
 * findable by it. Like `tours`, a key that matches no plan fails
 * `npm run lint` (see `scripts/check-data.mjs`).
 */
const planCodes: Record<string, string[]> = {
  "essentials-a26402": ["2860H32047", "2864H32047", "2868H32047", "2872H32047"],
  "essentials-f25401": ["1460H31030", "1466H31030"],
  "essentials-a27601": ["2876H42243"],
  "essentials-f26628": ["1466H22031"],
};

/**
 * The Matterport model id inside a tour URL, whichever shape the URL is.
 *
 * Matterport hands out two, and both get pasted into this file: the share
 * link `my.matterport.com/show/?m=<id>`, and the one the Copy Link button
 * gives you from inside your own model list,
 * `my.matterport.com/models/<id>?cta_origin=...`. They address the same
 * model, so both are read here rather than asking whoever files a tour to
 * convert one into the other by hand.
 *
 * Anything that is not a Matterport URL returns `undefined`, and the page
 * falls back to a plain link out for the same reason the video shelf does:
 * a broken frame tells a visitor nothing, a link at least goes somewhere.
 */
function matterportId(url: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (!/(^|\.)matterport\.com$/.test(parsed.hostname)) return undefined;

  const fromQuery = parsed.searchParams.get("m");
  if (fromQuery) return fromQuery;

  const fromPath = parsed.pathname.match(/^\/(?:models|show)\/([A-Za-z0-9]+)\/?$/);
  return fromPath?.[1];
}

/** RICOH360's embed hosts, whose links already are the embeddable viewer. */
const isRicohTour = (url: string) =>
  /^https:\/\/embed\.(ricoh360|ricohtours)\.com\//.test(url);

/**
 * The tour as an embeddable URL, or `undefined` if this is neither a
 * Matterport nor a RICOH360 link.
 *
 * `play=1` starts the visitor inside the house rather than on the dollhouse,
 * and `qs=1` skips the splash.
 */
export function tourEmbedUrl(url: string): string | undefined {
  if (isRicohTour(url)) return url;
  const id = matterportId(url);
  if (!id) return undefined;
  return `https://my.matterport.com/show/?m=${encodeURIComponent(id)}&play=1&qs=1`;
}

/**
 * The tour as a public share link — what "open full screen" should point at.
 *
 * Always the `/show/` form, because a `/models/` URL is the one Matterport
 * shows the account that owns the scan and it carries that dashboard's
 * tracking parameters. A visitor should get the plain share link, not our
 * `cta_origin`. Falls back to the URL as filed if it cannot be parsed.
 */
export function tourShareUrl(url: string): string {
  const id = matterportId(url);
  return id ? `https://my.matterport.com/show/?m=${encodeURIComponent(id)}` : url;
}

/**
 * A home's scenes with the feed's photographs laid in: one scene per
 * photograph, replacing the catalogue's scene of the same kind and keeping
 * the rest. The files themselves are registered in `lib/photos.ts`.
 */
function withFeedPhotos(name: string, base: Scene[], photos: InventoryListing["photos"]): Scene[] {
  if (!photos?.length) return base;
  const over = photos.map((p) => ({ kind: p.kind, caption: p.caption ?? `${name} — ${p.kind}` }));
  const kinds = new Set(over.map((s) => s.kind));
  return [...over, ...base.filter((s) => !kinds.has(s.kind))];
}

/**
 * Who says what is on the lot. When the platform's feed is connected (see
 * `lib/inventory.ts`) it is the only authority and `lotState` is ignored;
 * otherwise `lotState` is. Never both.
 */
const feedBySlug = new Map((inventory?.listings ?? []).map((l) => [l.slug, l]));
const overlay = (slug: string): InventoryListing | Partial<Listing> | undefined =>
  inventory ? feedBySlug.get(slug) : lotState[slug];

/**
 * Plans NERTO orders that Atlantic's site does not publish, so the import
 * never finds them. The facts are from Champion's literature plans for the
 * Essentials line, which Jordan Cloutier sent on Dec 22, 2026; nothing else
 * is claimed. No photograph or drawing of either is on the site yet.
 */
const unpublishedPlans: CatalogueEntry[] = [
  {
    slug: "essentials-1476h32120",
    name: "Essentials 1476H32120",
    builder: "Atlantic Homes",
    construction: "manufactured",
    series: "Essentials",
    model: "1476H32120",
    beds: 3,
    baths: 2,
    sqft: 1013,
    sections: "single",
    widthFt: 14,
    lengthFt: 76,
    dimensions: "13'4\" × 76'",
    scenes: [{ kind: "exterior", caption: "Essentials 1476H32120 — front elevation" }],
  },
  {
    slug: "essentials-2840h32024",
    name: "Essentials 2840H32024",
    builder: "Atlantic Homes",
    construction: "manufactured",
    series: "Essentials",
    model: "2840H32024",
    beds: 3,
    baths: 2,
    sqft: 1067,
    sections: "double",
    widthFt: 28,
    lengthFt: 40,
    dimensions: "26'8\" × 40'",
    scenes: [{ kind: "exterior", caption: "Essentials 2840H32024 — front elevation" }],
  },
];

/** NERTO's own tour leads; Pine Grove's follow, or stand in where it has none. */
function toursOf(slug: string): Pick<Listing, "tourUrl" | "moreTours"> {
  const [tourUrl, ...moreTours] = [tours[slug] ?? [], pineGroveTours[slug] ?? []].flat();
  return tourUrl ? { tourUrl, ...(moreTours.length ? { moreTours } : {}) } : {};
}

const catalogueEntries = [...catalogue, ...unpublishedPlans];
const catalogueSlugs = new Set(catalogueEntries.map((e) => e.slug));

/**
 * The catalogue as the site sees it: the manufacturers' published facts, with
 * NERTO's walkthroughs and lot state laid over the top, followed by any home
 * the feed carries that is not a catalogue plan — a pre-owned home, a spec
 * build. The sync script has already checked those carry name, beds, baths
 * and sq ft.
 */
export const listings: Listing[] = [
  ...catalogueEntries.map((entry): Listing => {
    const { photos, ...over } = (overlay(entry.slug) ?? {}) as InventoryListing;
    return {
      ...entry,
      /* A plan NERTO can order but does not stock. The homes on the lot
         override this from `lotState` or the feed. */
      status: "to-order",
      ...toursOf(entry.slug),
      ...(planPdfUrl(entry.slug) ? { planPdf: planPdfUrl(entry.slug) } : {}),
      ...(planNotes[entry.slug] ? { planNote: planNotes[entry.slug] } : {}),
      ...(planCodes[entry.slug] ? { planCodes: planCodes[entry.slug] } : {}),
      ...over,
      scenes: withFeedPhotos(entry.name, modelGalleries[entry.slug] ?? entry.scenes, photos),
    };
  }),
  ...[...feedBySlug.values()]
    .filter((l) => !catalogueSlugs.has(l.slug))
    .map(({ photos, ...l }): Listing => ({
      status: "available",
      ...(l as Omit<Listing, "status" | "scenes">),
      scenes: withFeedPhotos(l.name ?? l.slug, [], photos),
    })),
];

/* ------------------------------------------------------------------ *
 * Accessors
 * ------------------------------------------------------------------ */

export function getListing(slug: string): Listing | undefined {
  return listings.find((l) => l.slug === slug);
}

export function getPlan(listing: Listing): FloorPlan | undefined {
  return listing.planId ? floorPlans[listing.planId] : undefined;
}

export function featuredListings(): Listing[] {
  return listings.filter((l) => l.featured);
}

/** Homes that share a series or a community, minus the one being viewed. */
export function relatedListings(listing: Listing, count = 3): Listing[] {
  const scored = listings
    .filter((l) => l.slug !== listing.slug)
    .map((l) => ({
      listing: l,
      score:
        (l.series && l.series === listing.series ? 3 : 0) +
        (l.communitySlug && l.communitySlug === listing.communitySlug ? 2 : 0) +
        (l.beds === listing.beds ? 1 : 0) +
        (Math.abs(l.sqft - listing.sqft) < 400 ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.listing);
}

export const statusLabels: Record<ListingStatus, string> = {
  available: "Available",
  /* The catalogue's default. NERTO stocks five homes and orders the rest, so
     "available to order" is the honest word for almost every plan on the
     site — it is a home the dealership can build for you, not one standing
     on the lot today. */
  "to-order": "Available to order",
  pending: "Sale pending",
  sold: "Sold",
  "coming-soon": "Coming soon",
};

export const sectionLabels: Record<Sections, string> = {
  single: "Single-section",
  double: "Double-section",
  triple: "Triple-section",
};

/**
 * Series whose name is a bare product code and wants the noun after it —
 * "NETR" reads as a typo, "NETR Series" reads as a line. Everything else in
 * this catalogue is already a phrase a buyer would say out loud ("Main
 * Street", "Single-Section", "Cabin/Chalet") and is left alone: "Single-
 * Section Series" is worse English than "Single-Section".
 */
const SERIES_TAKING_SUFFIX = new Set(["NETR"]);

/** A series rendered as a label. */
export function seriesLabel(series: string): string {
  if (/\b(series|collection)$/i.test(series)) return series;
  return SERIES_TAKING_SUFFIX.has(series) ? `${series} Series` : series;
}

/**
 * How the home is built and inspected, as a buyer would pick it off a filter.
 *
 * This is the "home type" question, and it is not the width question: a
 * modular can be as wide as a double-section manufactured home and is still a
 * different animal — state code rather than HUD code, inspected by the state,
 * appraised and titled as real property.
 */
export const constructionLabels: Record<Construction, string> = {
  manufactured: "Manufactured",
  modular: "Modular",
};

export const constructionOrder: Construction[] = ["manufactured", "modular"];

export const sectionsOrder: Sections[] = ["single", "double", "triple"];

export const styleOrder: ArchStyle[] = [
  "farmhouse",
  "craftsman",
  "modern",
  "coastal",
  "lodge",
  "ranch",
];

export const styleLabels: Record<ArchStyle, string> = {
  farmhouse: "Modern farmhouse",
  craftsman: "Craftsman",
  modern: "Modern",
  coastal: "Coastal cottage",
  lodge: "Mountain lodge",
  ranch: "Ranch",
};

/** Series present in the catalogue, so the facet list follows the data. */
export const seriesList: string[] = [
  ...new Set(listings.map((l) => l.series).filter((s): s is string => Boolean(s))),
].sort();

const priced = listings.filter((l): l is Listing & { price: number } => l.price !== undefined);

/** Whether any home carries a price at all — the price UI hides when none do. */
export const hasPrices = priced.length > 0;

export const priceBounds = {
  min: hasPrices ? Math.min(...priced.map((l) => l.price)) : 0,
  max: hasPrices ? Math.max(...priced.map((l) => l.price)) : 0,
};

/* ------------------------------------------------------------------ *
 * Brands
 * ------------------------------------------------------------------ */

/**
 * The brands a shopper picks between on `/listings`, in the order they show.
 *
 * `builders` is every `builder` value that belongs to the brand. Atlantic
 * Homes is one of Champion Homes' own brands, and Champion is the name NERTO
 * and its buyers use, so Atlantic's plans are filed under it. Pine Grove and
 * Pleasant Valley are sister companies: to show them as one choice, move
 * Pleasant Valley's builder into Pine Grove's list and drop its entry.
 *
 * A builder in the catalogue that no brand claims fails `npm run lint` (see
 * `scripts/check-data.mjs`) — its homes would show only under "All homes".
 */
export const brands = [
  { id: "champion", label: "Champion", builders: ["Atlantic Homes", "Champion Homes"] },
  { id: "pine-grove", label: "Pine Grove", builders: ["Pine Grove Homes"] },
  { id: "pleasant-valley", label: "Pleasant Valley", builders: ["Pleasant Valley Homes"] },
] as const satisfies readonly { id: string; label: string; builders: readonly string[] }[];

export type BrandId = (typeof brands)[number]["id"];

export function brandOf(listing: Pick<Listing, "builder">) {
  return brands.find((b) => (b.builders as readonly string[]).includes(listing.builder ?? ""));
}

/* ------------------------------------------------------------------ *
 * Size categories
 * ------------------------------------------------------------------ */

/**
 * The buckets a buyer actually shops by — tiny, single, double, triple, mods.
 *
 * A note on how these are decided, because it matters. The obvious approach
 * is to sort purely on square footage, and plenty of dealership sites do
 * exactly that. It produces a lie: a 1,000-square-foot double-section home
 * filed under "Single wide" is a claim about its width, and it is wrong.
 *
 * So width comes from `sections`, which is the field that actually records
 * it, and square footage is only used for the tiny bucket and as the
 * fallback for a home whose `sections` was never filled in. The footprint
 * ranges shown under each label are computed from the homes really in that
 * bucket rather than being printed from a table, so they cannot drift away
 * from the catalogue.
 *
 * `modular` is the exception, and deliberately so: it is checked before any
 * width or footprint rule, because a modular is not a width at all. It is a
 * different code, a different inspection and a different appraisal, and a
 * buyer shopping for one is not comparing it to a 28-wide. Pleasant Valley's
 * plans land here whatever their footprint, which is what keeps the
 * double-section manufactured homes together under "Double wide".
 */
export type SizeCategory = "tiny" | "single" | "double" | "triple" | "modular";

/** Anything under this is a tiny home whatever its section count. */
const TINY_MAX_SQFT = 800;

/* Only reached by a home with no `sections` value — see the note above. */
const SQFT_FALLBACK: [number, SizeCategory][] = [
  [TINY_MAX_SQFT, "tiny"],
  [1200, "single"],
  [2000, "double"],
];

export function sizeCategoryOf(listing: Listing): SizeCategory {
  /* Before everything else: a modular is a build standard, not a width. */
  if (listing.construction === "modular") return "modular";
  if (listing.sqft < TINY_MAX_SQFT) return "tiny";
  if (listing.sections) return listing.sections;
  const match = SQFT_FALLBACK.find(([ceiling]) => listing.sqft < ceiling);
  return match ? match[1] : "triple";
}

export const sizeCategoryLabels: Record<SizeCategory, string> = {
  tiny: "Tiny home",
  single: "Single wide",
  double: "Double wide",
  triple: "Triple wide",
  modular: "Mods",
};

/** The longer label, for the page heading a bucket links to. */
export const sizeCategoryDescriptions: Record<SizeCategory, string> = {
  tiny: "Under 800 square feet, on one section.",
  single: "One section, delivered whole and set on your site.",
  double: "Two sections, joined on site — the most common home we set.",
  triple: "Three sections, for the widest floor plans we can deliver.",
  modular:
    "Built to the same state building code as a site-built house, inspected by the state and appraised as real property. Every one is built to order.",
};

/* The glyph on each bucket's button. Emoji rather than drawn icons on
   purpose: there is no icon set with four house silhouettes that read as
   "wider than the last one" at 32 pixels, and these do. Swap them for an
   `Icon` if a deployment would rather not use emoji. */
export const sizeCategoryGlyphs: Record<SizeCategory, string> = {
  tiny: "🏠",
  single: "🏡",
  double: "🏘️",
  triple: "🏰",
  modular: "🏗️",
};

export const sizeCategoryOrder: SizeCategory[] = [
  "tiny",
  "single",
  "double",
  "triple",
  "modular",
];

export type SizeCategoryFacet = {
  id: SizeCategory;
  label: string;
  /** How many homes are in it. Zero means the button is not worth showing. */
  count: number;
  /** The real footprint range of the homes in it, e.g. "812–1,144 sq ft". */
  range?: string;
  /** The glyph on the button. */
  glyph: string;
};

/** The buckets, measured against whatever catalogue is passed in. */
export function sizeCategoryFacets(from: Listing[] = listings): SizeCategoryFacet[] {
  return sizeCategoryOrder.map((id) => {
    const inBucket = from.filter((l) => sizeCategoryOf(l) === id);
    const sizes = inBucket.map((l) => l.sqft);
    const low = Math.min(...sizes);
    const high = Math.max(...sizes);
    return {
      id,
      label: sizeCategoryLabels[id],
      glyph: sizeCategoryGlyphs[id],
      count: inBucket.length,
      range: inBucket.length
        ? low === high
          ? `${low.toLocaleString()} sq ft`
          : `${low.toLocaleString()}–${high.toLocaleString()} sq ft`
        : undefined,
    };
  });
}
