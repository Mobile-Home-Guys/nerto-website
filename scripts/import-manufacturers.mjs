/**
 * Import the catalogue from the three manufacturers NERTO retails.
 *
 *   node scripts/import-manufacturers.mjs fetch    # cache the source JSON
 *   node scripts/import-manufacturers.mjs homes    # write lib/catalogue.generated.ts
 *   node scripts/import-manufacturers.mjs photos   # download + resize model imagery
 *   node scripts/import-manufacturers.mjs manifest # write lib/photos.generated.ts
 *
 * Add `--sheets` to `photos` to also cache every gallery shoot small, which
 * is what you read when re-tagging scenes by eye.
 *
 * Both sites are Squarespace, so every collection answers `?format=json` with
 * structured records rather than markup. That is what this reads: the model
 * code is the item title, the specs are in the excerpt, and the width class,
 * bedroom count and footprint band are Squarespace categories.
 *
 * Sources
 *   Pine Grove Homes (Pine Grove, PA) — HUD-code manufactured homes, four
 *   collections: ranch, community, single-section and multi-family. The NETR
 *   line ("Northeast True Ranch") is the one specified for the northern New
 *   England states, Maine included.
 *
 *   Pleasant Valley Homes (Pine Grove, PA) — state-code modular homes, one
 *   collection. The Lake Series is excluded on NERTO's instruction.
 *
 *   Atlantic Homes (Claysburg, PA), a Champion Homes brand — HUD-code and
 *   modular, published on Champion's platform rather than Squarespace. Read
 *   differently because of it; see "Atlantic Homes" below.
 *
 * What the sources do NOT carry, and this script therefore never invents:
 * price, section count for the modulars, year, HERS index, floor-plan
 * geometry, or prose beyond what the manufacturer itself wrote. Those stay
 * undefined and the site renders around them.
 *
 * Imagery differs by source and is treated differently because of it:
 *   Pine Grove leads each model with its floor-plan DRAWING. That is imported
 *   as `planImage` — a labelled drawing, never passed off as a photograph.
 *   Pleasant Valley leads each model with an exterior RENDERING. That is
 *   imported as the home's exterior scene. A rendering is a drawing of a
 *   house that has not been built yet, and the site says so in its footer.
 *   Its floor-plan drawing, where the model page publishes one as an image,
 *   is read off that page and imported as `planImage` as well — see
 *   `pvPlans` below, which takes a drawing only when the filename says it is
 *   one, and reports the models that publish a PDF instead.
 *   Real PHOTOGRAPHS exist only in Pine Grove's per-model gallery pages —
 *   about 150 of them, of which 88 belong to plans still in the catalogue.
 *   Those are matched, verified against the model number in their own
 *   filenames, and scene-tagged; see `galleries` at the foot of this file.
 *
 * Which leaves most of the catalogue with a drawing and no photograph, and
 * that is fine: `components/artwork/scene.tsx` falls back to the drawing,
 * captioned as one, exactly as Pine Grove's own model pages do.
 */
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const CACHE = ".cache/manufacturers";
const OUT_PHOTOS = "public/photos/homes";
const OUT_PLANS = "public/photos/plans";
const OUT_TS = "lib/catalogue.generated.ts";

/** `photos --sheets` also caches each shoot small, for hand re-tagging. */
const WANT_SHEETS = process.argv.includes("--sheets");

/** Every source collection, and what is true of every home in it. */
const SOURCES = [
  {
    key: "pg-ranch",
    url: "https://www.pinegrovehomes.com/ranch-homes",
    builder: "Pine Grove Homes",
    construction: "manufactured",
    sections: "double",
    collection: "Ranch",
  },
  {
    key: "pg-community",
    url: "https://www.pinegrovehomes.com/community-homes",
    builder: "Pine Grove Homes",
    construction: "manufactured",
    sections: "double",
    collection: "Community",
  },
  {
    key: "pg-single",
    url: "https://www.pinegrovehomes.com/single-section-homes",
    builder: "Pine Grove Homes",
    construction: "manufactured",
    sections: "single",
    collection: "Single-Section",
  },
  {
    key: "pg-multifamily",
    url: "https://www.pinegrovehomes.com/multifamily-homes",
    builder: "Pine Grove Homes",
    construction: "manufactured",
    sections: "double",
    collection: "Multi-Family",
  },
  {
    key: "pv",
    url: "https://pleasantvalleymodularhomes.com/homes",
    builder: "Pleasant Valley Homes",
    construction: "modular",
    /* Pleasant Valley does not publish a section count per plan, so none is
       written. The modular size bucket is driven by `construction`, not by
       `sections`, precisely so this can stay honestly absent. */
    sections: undefined,
    collection: "Modular",
  },
];

/**
 * Excluded on NERTO's instruction: it does not carry the Lake Series. Matched
 * on the name prefix, which is how Pleasant Valley names the line — every one
 * of them is "Lake <something>".
 */
const isLakeSeries = (title) => /^lake\s/i.test(title);

/**
 * Pine Grove photographs its model homes and publishes each shoot as its own
 * gallery page — around 150 of them, one per model, some with a shoot per
 * show year. These are the only real photographs in the import; the rest of
 * the catalogue carries a drawing or a rendering, and says so.
 *
 * They are Pine Grove's photographs of that model, not photographs of the
 * particular house standing on River Road, so captions stay generic and the
 * photography note in `components/site-footer.tsx` still applies. Replace
 * them with NERTO's own shots of its own homes when there are some.
 *
 * Galleries are discovered from Pine Grove's sitemap rather than listed here,
 * because the naming is not consistent enough to construct: `g3002-gallery`,
 * `g-1883-gallery`, `netr-g3157-gallery`, `netrg3465-gallery-2025` and
 * `netr3157-gallery-2025` are all real. `galleryKey` below normalises both
 * sides of the match; `verifyGallery` then checks the photographs actually
 * belong to the model before any of them is used.
 */
const SITEMAP = "https://www.pinegrovehomes.com/sitemap.xml";

/**
 * A comparable key for a gallery slug or a listing slug.
 *
 * Returns `{ netr, prefix, digits }`. The NETR flag is kept separate and is
 * never ignored: `g3465-gallery` and `netrg3465-gallery-2025` are two
 * different houses, and conflating them would put one model's photographs on
 * the other's page.
 *
 * Only the `-gallery…` tail is stripped, and that removes the show year with
 * it, because every year suffix Pine Grove uses sits after it
 * (`netrg3465-gallery-2025`). Do NOT also strip a trailing `-19xx`/`-20xx`:
 * a great many model codes ARE those numbers — G-1941, G-2088, GH-2017 — and
 * treating them as years silently erases the model.
 */
function galleryKey(slug) {
  const bare = slug.replace(/-gallery.*$/, "").toLowerCase();
  const netr = /netr/.test(bare);
  const rest = bare.replace(/netr/, "");
  /* Every digit run, joined: Pine Grove writes the same model as `G-16-624`
     in its catalogue and `g16624` in its gallery slug, so reading only the
     first run would compare "16" against "16624" and match nothing. */
  const digits = (rest.match(/\d+/g) ?? []).join("");
  if (!digits) return undefined;
  return { netr, prefix: rest.match(/[a-z]+/)?.[0] ?? "", digits };
}

/** The show year in a gallery slug, for preferring the most recent shoot. */
function galleryYear(slug) {
  return Number(slug.match(/-((?:19|20)\d{2})\d*(?:-gallery)?/)?.[1] ?? 0);
}

/**
 * Does this gallery's own filenames agree that it is the model we matched it
 * to?
 *
 * Many of Pine Grove's photographs are named after the model — `3463-01.JPG`,
 * `G-3002 Kitchen.JPG` — which is a free check on the slug matching above. If
 * the filenames name a *different* model number, the match is rejected; if
 * they name no model at all (`DSC_0015.JPG`), there is nothing to contradict
 * and the match stands on the slug alone.
 *
 * Camera date stamps are stripped first. Plenty of these shoots are named
 * `2013-03-21 14.24.24.jpg`, and reading "2013" as a model number rejects a
 * perfectly good gallery — which it did, for four of them, until this did.
 */
function modelNumbersIn(alt) {
  const withoutTimestamps = alt
    .replace(/\b(?:19|20)\d{2}[-_.]\d{2}[-_.]\d{2}\b/g, " ")
    .replace(/\b\d{2}[.:_-]\d{2}[.:_-]\d{2}\b/g, " ");
  return [...withoutTimestamps.matchAll(/\b(\d{3,5})\b/g)].map((m) => m[1]);
}

/**
 * `digits` is every digit run in the model code joined up — G-16-630 becomes
 * "16630" — while a filename may carry only part of it (`16-630-01.JPG`
 * yields "630"). So the comparison is containment either way, which still
 * rejects a genuinely different model (3465 neither contains nor is contained
 * by 3557) without rejecting a model written with a separator.
 */
function verifyGallery(images, digits) {
  const named = images.flatMap((i) => modelNumbersIn(i.alt));
  if (named.length === 0) return true;
  return named.some((n) => digits.includes(n) || n.includes(digits));
}

/**
 * Which scene a photograph is of, read from its filename.
 *
 * Pine Grove's better shoots name the room — `03-Living Room.jpg`,
 * `G-3002 Kitchen.JPG` — and those are classified exactly. The rest are
 * camera filenames (`DSC_0015.JPG`) carrying nothing, and get no scene: for
 * those galleries only the first photograph is used, as an exterior, because
 * every shoot in this catalogue opens on the front of the house.
 */
const SCENE_PATTERNS = [
  ["exterior", /\b(front|exterior|elevation|ext)\b/i],
  ["porch", /\b(porch|deck|patio)\b/i],
  ["kitchen", /\b(kitchen|dining)\b/i],
  ["living", /\b(living|family|great ?room|entry|foyer)\b/i],
  ["bedroom", /\b(bed ?room|bedroom|master|primary suite)\b/i],
  ["bath", /\b(bath|shower|vanity|ensuite|en-suite)\b/i],
];

function sceneOf(alt) {
  return SCENE_PATTERNS.find(([, re]) => re.test(alt))?.[0];
}

/**
 * Hand-tagged scenes, which beat anything derived from a filename.
 *
 * Indices are into the gallery's ordered image list and were read off the
 * contact sheets `photos` writes into `.cache/`. These three galleries carry
 * camera filenames with no room in them, and they are the homes standing on
 * the lot, so they were worth tagging by eye. ZK-1100's exterior is index 2 —
 * a plain photograph of the home — in preference to the dusk shot at index 0,
 * which is a rendering.
 */
const ON_LOT_SCENES = {
  "netr-g-3157": { exterior: 0, living: 4, kitchen: 8, bath: 12 },
  "zk-1100": { exterior: 2, living: 7, kitchen: 5, bedroom: 10, bath: 11 },
  "g-3002": { exterior: 0, living: 3, kitchen: 1 },
};

/** Scene order on a listing, so the gallery reads the way a walkthrough goes. */
const SCENE_ORDER = ["exterior", "living", "kitchen", "bedroom", "bath", "porch"];

const SCENE_CAPTIONS = {
  exterior: "Front elevation",
  living: "Living room",
  kitchen: "Kitchen",
  bedroom: "Primary bedroom",
  bath: "Primary bath",
  porch: "Covered porch",
};

/* ------------------------------------------------------------------ *
 * Fetching
 * ------------------------------------------------------------------ */

async function cached(name, fetcher) {
  const file = path.join(CACHE, name);
  if (existsSync(file)) return JSON.parse(await readFile(file, "utf8"));
  const data = await fetcher();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}

async function collection(source) {
  return cached(`${source.key}.json`, async () => {
    const res = await fetch(`${source.url}?format=json`);
    if (!res.ok) throw new Error(`${source.url}: HTTP ${res.status}`);
    const body = await res.json();
    return body.items ?? [];
  });
}

/* ------------------------------------------------------------------ *
 * Parsing
 *
 * The excerpt is one line of manufacturer copy carrying every spec:
 *   Pine Grove   27'4" x 52' | 3 Bed 2.5 Bath | 1,496 sq. ft.
 *   Pleasant Vy  2 Bedrooms | 1 Bath | 1,042 sq. ft.
 * Everything below reads that line and the Squarespace categories, and
 * returns undefined for anything it cannot read rather than guessing.
 * ------------------------------------------------------------------ */

const strip = (html) =>
  (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

const int = (s) => (s === undefined ? undefined : Number(String(s).replace(/,/g, "")));

function parseSpecs(text) {
  const sqft = int(text.match(/([\d,]+)\s*sq\.?\s*ft/i)?.[1]);
  const beds = int(text.match(/(\d+)\s*Bed(?:room)?s?\b/i)?.[1]);
  const baths = Number(text.match(/([\d.]+)\s*Bath(?:room)?s?\b/i)?.[1]);
  return {
    sqft,
    beds,
    baths: Number.isFinite(baths) ? baths : undefined,
  };
}

/** Feet-and-inches to a decimal number of feet: `26'8"` → 26.667. */
function feet(ft, inches) {
  return Number(ft) + (inches ? Number(inches) / 12 : 0);
}

/**
 * The manufacturer's own dimension string and a numeric footprint from it.
 *
 * Pine Grove writes real box dimensions (`26'8" x 52'`), which are always a
 * few inches under the nominal width everyone actually says — a 26'8" home is
 * a 27-wide, a 27'4" home is a 28-wide. So the exact string is kept verbatim
 * for display and the numeric width is taken from the site's own width
 * category, which carries the nominal figure. Where a length is given as a
 * range (`52'/40'`) the longer figure is used and the string keeps both.
 */
function parseDimensions(text, categories) {
  const m = text.match(
    /(\d+)\s*(?:'\s*(\d+)\s*")?\s*[x×]\s*(\d+)\s*(?:'\s*(\d+)\s*")?\s*'?(?:\s*\/\s*(\d+))?/,
  );
  if (!m) return {};

  const rawWidth = feet(m[1], m[2]);
  const rawLength = feet(m[3], m[4]);
  const altLength = m[5] ? Number(m[5]) : undefined;

  const nominal = (categories ?? [])
    .map((c) => c.match(/(\d+)-Wide/i)?.[1])
    .find(Boolean);

  const widthFt = nominal ? Number(nominal) : Math.round(rawWidth);
  const lengthFt = Math.round(Math.max(rawLength, altLength ?? 0));

  /* Rebuilt rather than sliced out of the excerpt so it reads consistently
     whichever of the source's several notations the model used. */
  const asFeet = (v) => {
    const f = Math.floor(v + 1e-9);
    const i = Math.round((v - f) * 12);
    return i ? `${f}'${i}"` : `${f}'`;
  };
  const dimensions =
    `${asFeet(rawWidth)} × ${asFeet(rawLength)}` + (altLength ? `/${altLength}'` : "");

  return { widthFt, lengthFt, dimensions };
}

/* Pleasant Valley files every plan under an architectural collection. The
   first match wins, so the specific lines beat the generic shapes. */
const PV_SERIES = [
  "Main Street",
  "Cabin/Chalet",
  "Galley-Hearth",
  "L-Hearth",
  "Coastal",
  "Leisure",
  "Two-Story",
  "Cape",
  "Ranch",
  "Multi",
];

const PV_STYLE = {
  Ranch: "ranch",
  Cape: "farmhouse",
  Coastal: "coastal",
  "Cabin/Chalet": "lodge",
  Leisure: "lodge",
  "Two-Story": "farmhouse",
};

function seriesFor(source, item) {
  if (source.key === "pv") {
    const cats = item.categories ?? [];
    if (cats.includes("adu")) return "ADU";
    const hit = PV_SERIES.find((s) => cats.includes(s));
    return hit === "Multi" ? "Multi-Family" : hit;
  }
  /* NETR is Pine Grove's northern-states specification and the one that
     matters in Maine, so it is a series in its own right rather than a prefix
     buried in the model code. */
  if (/^NETR\b/i.test(item.title)) return "NETR";
  return source.collection;
}

function styleFor(source, item) {
  if (source.key === "pv") {
    const hit = PV_SERIES.find((s) => (item.categories ?? []).includes(s));
    return PV_STYLE[hit];
  }
  return source.collection === "Ranch" ? "ranch" : undefined;
}

/**
 * The image URL to actually download for an item.
 *
 * Squarespace gives some products an `assetUrl` on `static1.squarespace.com`
 * with no filename on the end. That URL resolves — with a 200, which is the
 * trap — to a blank white placeholder rather than the product image, and it
 * silently produced 89 empty floor plans before this existed. The real file
 * is on `images.squarespace-cdn.com`, either as the main asset or on the
 * item's first child.
 */
function pickAsset(item) {
  const cdn = (u) => typeof u === "string" && u.includes("images.squarespace-cdn.com");
  if (cdn(item.assetUrl)) return item.assetUrl;
  return (item.items ?? []).map((i) => i.assetUrl).find(cdn) ?? item.assetUrl;
}

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** One source record to one catalogue entry, or null when it cannot be read. */
function toEntry(source, item) {
  const text = strip(item.excerpt);
  const specs = parseSpecs(text);

  /* A listing with no bedroom count, bathroom count or footprint is not a
     listing. Rather than filling the hole, the home is skipped and reported. */
  if (!specs.sqft || !specs.beds || specs.baths === undefined) return null;

  const dims = parseDimensions(text, item.categories);
  const title = strip(item.title);

  /* The manufacturer's own prose, where there is any. Pleasant Valley writes a
     paragraph per plan; Pine Grove writes only the spec line, which is already
     rendered as specs and would read as filler repeated back as a story. */
  const prose = text
    .replace(/\[?\s*(floor plan pdf|home sales sheet)\s*\(?pdf\)?\s*\]?/gi, "")
    .replace(/^[^|]*\|[^|]*\|[^|]*(sq\.?\s*ft\.?)/i, "")
    .trim();

  return {
    slug: slugify(title),
    name: title,
    builder: source.builder,
    construction: source.construction,
    series: seriesFor(source, item),
    model: source.key === "pv" ? undefined : title,
    beds: specs.beds,
    baths: specs.baths,
    sqft: specs.sqft,
    sections: source.sections,
    widthFt: dims.widthFt,
    lengthFt: dims.lengthFt,
    dimensions: dims.dimensions,
    style: styleFor(source, item),
    story: prose.length > 80 ? [prose] : undefined,
    sourceUrl: new URL(item.fullUrl, source.url).href,
    /* Carried for the photos command, stripped before the file is written. */
    _asset: pickAsset(item),
    _sourceKey: source.key,
  };
}

async function entries() {
  const out = [];
  const skipped = [];
  for (const source of SOURCES) {
    for (const item of await collection(source)) {
      if (source.key === "pv" && isLakeSeries(item.title)) continue;
      const entry = toEntry(source, item);
      if (entry) out.push(entry);
      else skipped.push(`${source.key}: ${strip(item.title)}`);
    }
  }

  for (const record of await atlanticRecords()) {
    const entry = atlanticEntry(record);
    if (entry) out.push(entry);
    else skipped.push(`${ATLANTIC.key}: ${record.attrs.name ?? record.url}`);
  }

  /* Two collections can carry the same model code. Keep the first and report
     the clash rather than writing a duplicate slug the router cannot resolve. */
  const seen = new Map();
  const unique = [];
  for (const e of out) {
    if (seen.has(e.slug)) {
      skipped.push(`duplicate slug ${e.slug} (${e.name})`);
      continue;
    }
    seen.set(e.slug, e);
    unique.push(e);
  }
  return { entries: unique, skipped };
}

/* ------------------------------------------------------------------ *
 * Atlantic Homes (Claysburg, PA) — a Champion Homes brand
 *
 * Not Squarespace: Atlantic's models are published on Champion's own
 * platform at atlantichomespa.com, one server-rendered page per model, listed
 * in that site's models sitemap. Every page carries its facts as attributes on
 * <body> — `data-model-name`, `-beds`, `-baths`, `-footage`, `-house-type`
 * (Single-/Multi-Section), `-building-code` (HUD, MOD, or "HUD or MOD"),
 * `-series` and `-series-factory-brand` — and that is what this reads, not
 * the page copy. The gallery is in labelled panels (`panel-floor-plans`,
 * `panel-elevation`, `panel-photos`), images on Champion's Scene7 CDN.
 *
 * What the pages do NOT carry as text: dimensions. Those are only on the
 * drawings, so they were read off the drawings by eye and written into
 * `ATLANTIC_CHECKED` below, together with which drawing and which
 * photographs each home uses. Champion reuses pictures between sister plans —
 * the 1666H22197 page shows a 1676H exterior and a photograph from another
 * Champion series, the 52' Catena page shows a 60' Catena — so nothing is
 * taken from a gallery unless it has been looked at.
 *
 * A model the table does not know (new upstream) is still imported, from its
 * page attributes, with its first drawing and no photographs, and reported,
 * so it can be looked at and added.
 * ------------------------------------------------------------------ */

const ATLANTIC = {
  key: "atlantic",
  url: "https://www.atlantichomespa.com/models",
  sitemap: "https://www.atlantichomespa.com/models-sitemap.xml",
  builder: "Atlantic Homes",
};

/**
 * Box width on the drawing → the nominal width everyone says out loud.
 * Atlantic's own model codes spell the nominal figure — 1466H… is drawn
 * 13'4" wide, 2852H… 26'8", 3260H… 30'4" — so this is their mapping, not ours.
 */
const ATLANTIC_NOMINAL_WIDTH = { "13'4\"": 14, "15'2\"": 16, "23'4\"": 24, "26'8\"": 28, "30'4\"": 32 };

/**
 * Read by eye, December 2026, from every model page and every drawing on it.
 *
 *   dims    the box size on the drawing, where one drawing settles it
 *   plans   which floor-plan images to publish, in order (several are stacked)
 *   scenes  which photograph fills which scene, by Scene7 filename
 *
 * Every multi-section plan here was checked to be two sections wide
 * (23'4"–30'4"); Champion's "Multi-Section" is written as `double` on that
 * basis, and a new model is not assumed to be.
 */
const ATLANTIC_CHECKED = {
  /* Photographs named "Catena 60" are of a 60' Catena and are not used on this 52' plan. */
  "catena": {
    dims: `26'8" × 52'`,
    plans: ["atlantic-homes-catena-52-wide"],
    scenes: { living: "007-Catena-living-room-4", kitchen: "Catena-kitchen-4", bath: "Catena-master-bath-2" },
  },
  "catena-2-10-by-atlantic": {
    dims: `26'8" × 52'`,
    plans: ["Main-122-Catena-2-10-2"],
    scenes: { exterior: "007-catena-2-10-exterior-4-1", living: "007-catena-2-10-staged-living-room-1-2", kitchen: "007-catena-2-10-staged-kitchen-1-1", bedroom: "007-catena-2-10-staged-primary-bedroom-1", bath: "007-catena-2-10-primary-bath-1-1" },
  },
  /* A 58'8" variant is also published; the 56' is the one the published 1,493 sq ft describes. */
  "ctn2-25-by-atlantic": {
    dims: `26'8" × 56'`,
    plans: ["007-catena-catena-2-25-by-atlantic-56-standard"],
    scenes: { exterior: "CNT2-25 Exterior (4)", living: "CNT2-25 Staged (4)", kitchen: "CNT2-25 Staged (2)", bath: "CNT2-25 Primary Bath (1)" },
  },
  "essentials-1666h22197": {
    plans: [],
    scenes: { living: "Essentials-1666H22197-VS-Living-Room-2", kitchen: "Essentials--1666H-Kitchen-2", bedroom: "Essentials-1666H22197-VS-Primary-Bedroom", bath: "Essentials-1666H22197-Primary-Bath-2" },
  },
  "essentials-1676h32197": {
    dims: `15'2" × 76'`,
    plans: ["007-atlantic-homes-essentials-1676h32197"],
    scenes: { exterior: "Essentials-1676H32197-exterior", kitchen: "Essentials-1676H-Kitchen-3" },
  },
  "essentials-26402": {
    dims: `26'8" × 72'`,
    plans: ["essentials-26402-standard-800x348"],
    scenes: { living: "Essentials-26402-Living-Room-3", kitchen: "Essentials-26402-Kitchen-2", bedroom: "Essentials-26402-Primary-Bedroom-2", bath: "Essentials-26402-Primary-Bath-2" },
  },
  "essentials-26610": {
    dims: `15'2" × 72'`,
    plans: ["007-atlantic-essentials-essentials26610-main-image"],
    scenes: { exterior: "007-atlantic-essentials-essentials26610-exterior-1", living: "007-atlantic-essentials-essentials26610-living-room-1", kitchen: "007-atlantic-essentials-essentials26610-kitchen-1", bedroom: "007-atlantic-essentials-essentials26610-primary-bedroom-1", bath: "007-atlantic-essentials-essentials26610-primary-bath-1" },
  },
  "essentials-2852h32475": {
    dims: `26'8" × 52'`,
    plans: ["007-atlantic-essentials-essentials2852H32475-main-image"],
    scenes: { exterior: "007-atlantic-essentials-essentials2852H32475-exterior-1", living: "007-atlantic-essentials-essentials2852H32475-living-room-1", kitchen: "007-atlantic-essentials-essentials2852H32475-kitchen-2", bedroom: "007-atlantic-essentials-essentials2852H32475-priamry-bed-2", bath: "007-atlantic-essentials-essentials2852H32475-primary-bath-1" },
  },
  "essentials-2856h32439": {
    dims: `26'8" × 56'`,
    plans: ["007-essentials-2856h32439-standard"],
    scenes: { exterior: "007-essentials-2856h32439-exterior-1", living: "007-essentials-2856h32439-living-room-1", kitchen: "007-essentials-2856h32439-kitchen-1", bedroom: "007-essentials-2856h32439-primary-bedroom-staged-1", bath: "007-essentials-2856h32439-primary-bath-1", porch: "007-essentials-2856h32439-exterior-porch-1" },
  },
  /* Drawing gives 60' at the house and 62'8" over the porches; no single box size is claimed. */
  "essentials-2863h32g04": {
    plans: ["essentials-2863h32g04-standard"],
    scenes: { exterior: "007-essentials-2863h32g04-split-roof-elevation", living: "Essentials-2863H32G04-VS-Living-Room-1", kitchen: "Essentials-2863H32G04-VS-Kitchen", bedroom: "Essentials-2863H32G04-VS-Primary-Bedroom", bath: "Essentials-2863H32G04-Primary-Bath-1" },
  },
  "essentials-2864h32373": {
    dims: `26'8" × 64'`,
    plans: ["essentials-2864h32373-standard-800x387"],
    scenes: { exterior: "007 Essentials 2864H32373 Elevation HR", living: "Essentials-2864H32373-Living-Room-1", kitchen: "Essentials-2864H32373-Kitchen-4", bath: "Essentials-2864H32373-Primary-Bath-1" },
  },
  "essentials-a23801": {
    dims: `26'8" × 38'`,
    plans: ["essentials-2832h31234-a23801-standard"],
    scenes: { exterior: "essentials-a23801-exterior", living: "Essentials-23801-Living-Room-1", kitchen: "Essentials 23801 Kitchen 3 Edit", bedroom: "Essentials-23801-Primary-Bedroom-3", bath: "Essentials-23801-Primary-Bath" },
  },
  "essentials-a24402": {
    dims: `26'8" × 44'`,
    plans: ["essentials-2844h32062-a24402-standard"],
    scenes: { exterior: "Essentials-24402-Exterior-1", living: "Essentials-24402-Living-and-Kitchen", kitchen: "Essentials-24402-Kitchen-5", bedroom: "E-24402 master bedroom 2", bath: "Essentials-24402-Master-Bath-3" },
  },
  "essentials-a24403": {
    dims: `26'8" × 44'`,
    plans: ["essentials-2844h32233-a24403-44-standard"],
  },
  "essentials-a24807": {
    dims: `26'8" × 48'`,
    plans: ["24807-standard"],
    scenes: { exterior: "Essentials-A24807-exterior" },
  },
  "essentials-a25002": {
    plans: [],
    scenes: { exterior: "essentials-a25002-ext", living: "Essentials-A25002-living-room-3", kitchen: "Essentials-A25002-kitchen-3", bath: "Essentials-A25002-master-bath-4" },
  },
  "essentials-a25207": {
    dims: `26'8" × 52'`,
    plans: ["essentials-2852h32235-a25207-standard"],
    scenes: { living: "Essentials A25207 living room 3", kitchen: "Essentials A25207 kitchen 1", bedroom: "Essentials A25207 master bedroom 1", bath: "Essentials A25207 master bathroom 1" },
  },
  "essentials-a25211": {
    dims: `26'8" × 52'`,
    plans: ["essentials-2852h32236-a25211-standard"],
    scenes: { exterior: "Essential-A25211-Exterior-1", living: "Essential-A25211-Living-Room-3-claysburg", kitchen: "Essential-A25211-Kitchen-4-claysburg", bath: "Essential-A25211-Primary-Bath-1-claysburg" },
  },
  "essentials-a25216": {
    dims: `26'8" × 52'`,
    plans: ["essentials-2852h32237-a25216-standard"],
    scenes: { living: "Essentials-A25216-living-room-1", kitchen: "Essentials-A25216-kitchen-2", bath: "Essentials-A25216-master-bath-1" },
  },
  "essentials-a25609": {
    dims: `26'8" × 56'`,
    plans: ["essentials-2856h132239-a25609-standard"],
    scenes: { exterior: "essentials-a25609-exterior" },
  },
  "essentials-a25615": {
    dims: `26'8" × 56'`,
    plans: ["essentials-2856h32240-a25615-standard"],
    scenes: { exterior: "Essentials-A-25615-Exterior-3", living: "Essentials-A-25615-Living-Room-1", kitchen: "Essentials-A-25615-Kitchen-4", bedroom: "Essentials-A-25615-Master-Bedroom-1", bath: "Essentials-A-25615-Master-Bath-1" },
  },
  "essentials-a26003": {
    dims: `26'8" × 60'`,
    plans: ["essentials-2860h32034-a26003-standard"],
    scenes: { exterior: "Essentials-A26003-exterior" },
  },
  "essentials-a26006": {
    dims: `26'8" × 60'`,
    plans: ["essentials-2860h32241-a26006-standard"],
    scenes: { living: "essentials-a-26006-living-room-2", kitchen: "essentials-a-26006-kitchen-4", bedroom: "essentials-a-26006-master-bedroom-1", bath: "essentials-a-26006-master-bathroom-1" },
  },
  "essentials-a26008": {
    dims: `26'8" × 60'`,
    plans: ["26008-standard"],
    scenes: { exterior: "Essentials-A26008-exterior-1", living: "Essentials-A26008-living-room-1", kitchen: "Essentials-A26008-kitchen-1A", bath: "Essentials-A26008-master-bath-1" },
  },
  "essentials-a26010": {
    dims: `26'8" × 60'`,
    plans: ["007-claysburg-essentials-2860h32263-a26010-standard-800x401"],
    scenes: { exterior: "Essentials-A-26010-Exterior-3", living: "Essentials-A-26010-Living-Room-2", kitchen: "Essentials-A-26010-Kitchen-2", bedroom: "Essentials-A-26010-Master-Bedroom-3", bath: "Essentials-A-26010-Master-Bath-3" },
  },
  "essentials-a26202": {
    dims: `26'8" × 62'`,
    plans: ["essentials-2862h32242-a26202-standard"],
    scenes: { exterior: "essentials-26202-ext", living: "Essentials-A26202-living-room-4", kitchen: "Essentials-A26202-kitchen-4", bath: "Essentials-A26202-master-bath-4" },
  },
  /* Champion publishes 60', 64', 68' and 72' drawings; the 64' is the one the published 1,707 sq ft describes. */
  "essentials-a26402": {
    dims: `26'8" × 64'`,
    plans: ["_0000s_0012_essentials-h32047-64-standard"],
    scenes: { exterior: "essentials-a26402-exteriora", living: "Essentials-A26402-living-room-1", kitchen: "Essentials-A26402-Kitchen-8-2023", bedroom: "Essentials-A26402-Primary-Bedroom-3-2023", bath: "Essentials-A26402-Primary-Bath-6-2023" },
  },
  "essentials-a27601": {
    dims: `26'8" × 76'`,
    plans: ["essentials-2876h42243-a27601-standard"],
    scenes: { exterior: "Essentials-A27601-elevation" },
  },
  "essentials-a44830": {
    dims: `26'8" × 48'`,
    plans: ["Essentials-2848H32246-A44830-Main-Image"],
  },
  "essentials-a45231": {
    dims: `26'8" × 52'`,
    plans: ["essentials-2852h32233-a45231-52-standard"],
  },
  "essentials-a46026": {
    dims: `26'8" × 60'`,
    plans: ["007-essentials-a46026-main-image"],
    scenes: { exterior: "007-essentials-a46026-exterior-1", living: "007-essentials-a46026-living-room-1", kitchen: "007-essentials-a46026-kitchen-1", bedroom: "007-essentials-a46026-primary-bedroom-1", bath: "007-essentials-a46026-primary-bath-1" },
  },
  /* Two different 64' four-bedroom layouts are published under this code; the first one Champion lists is used. */
  "essentials-a46427": {
    dims: `26'8" × 64'`,
    plans: ["Essentials-2864H42264-A46427-Main-Image"],
    scenes: { exterior: "Essentials-46427-Exterior-1-", living: "Essentials-46427-Living-Room-3-", kitchen: "Essentials-46427-Kitchen-1", bedroom: "Essentials-46427-Master-Bedroom-3-", bath: "Essentials-46427-Master-Bath-3-" },
  },
  "essentials-b24201": {
    dims: `23'4" × 42'`,
    plans: ["Essentials-B24201-Main-Image"],
  },
  "essentials-b24401": {
    dims: `23'4" × 44'`,
    plans: ["Essentials-2444H32029-B24401-Main-Image"],
  },
  "essentials-b74852": {
    dims: `23'4" × 48'`,
    plans: ["Essentials-2448H32160-B74852-Main-Image"],
  },
  "essentials-e25211": {
    dims: `30'4" × 52'`,
    plans: ["essentials-e25211-standard"],
    scenes: { exterior: "essentials-e-25211-ext", living: "Essentials-E25211-living-room-3", kitchen: "Essentials-E25211-kitchen-6", bath: "Essentials-E25211-master-bath-2" },
  },
  "essentials-e46028": {
    dims: `30'4" × 60'`,
    plans: ["Essentials-3260H32182-E46028-Main-Image"],
  },
  "essentials-e47632": {
    dims: `30'4" × 76'`,
    plans: ["Essentials-3276H43249-E47632-Main-Image"],
  },
  /* Five drawings, one per length Champion offers (54', 60', 60' two-bed, 66', 66'); stacked, the 54' first because it is the one the published 720 sq ft describes. No single box size is claimed. */
  "essentials-f25401": {
    plans: ["f25401-54-1454h21030-standard", "f25401-60-1460h22030-standard", "f25401-60-2bed-1460h31030-standard", "f25401-66-1466h32030-standard", "f25401-66-1466h31030-standard"],
    scenes: { exterior: "F25401 Exterior 10", living: "F25401 Living Room Staged (1)", kitchen: "F25401 Kitchen (3)", bedroom: "F25401 Primary Bedroom Staged", bath: "F25401 Primary Bath1" },
  },
  "essentials-f26005": {
    dims: `13'4" × 60'`,
    plans: ["Essentials-1460H21118-Main-Image"],
  },
  "essentials-f26610": {
    dims: `13'4" × 66'`,
    plans: ["f26610-1466h32082-standard"],
  },
  "essentials-f26628": {
    dims: `13'4" × 66'`,
    plans: ["f26628-1466h22031-standard"],
  },
  "essentials-f44831": {
    dims: `13'4" × 48'`,
    plans: ["007-atlantic-homes-essentials-f44831"],
  },
  /* The only drawing published is a 66' three-bedroom (1466H31118), which is not the 747 sq ft two-bedroom the page lists, so no plan is shown. */
  "essentials-f45626": {
    plans: [],
  },
  "essentials-f46025": {
    dims: `13'4" × 60'`,
    plans: ["007-atlantic-homes-essentials-f46025"],
    scenes: { living: "Essentials 46025 living room 2", kitchen: "Essentials 46025 kitchen 5" },
  },
  "essentials-l27602": {
    dims: `15'2" × 76'`,
    plans: ["007-claysburg-l27602-1676h32132-standard-800x222"],
    scenes: { exterior: "e-27602-elevation", living: "E-27602 family room 4", kitchen: "E-27602 kitchen 2", bedroom: "E-27602 master bedroom 3", bath: "E-27602 master bathroom" },
  },
  "essentials-l27607": {
    dims: `15'2" × 76'`,
    plans: ["007-claysburg-essentials-l27607-1676h32124-standard-800x222"],
    scenes: { exterior: "Essentials-27607-Exterior-1", living: "Essentials-27607-Living-Room-2", kitchen: "Essentials-27607-Kitchen-4", bedroom: "Essentials-27607-Master-Bedroom-1", bath: "Essentials-27607-Master-Bath-1" },
  },
  "essentials-l27612": {
    dims: `15'2" × 76'`,
    plans: ["007-essentials-l27612-main-image"],
    scenes: { exterior: "007-essentials-l27612-exterior-1", living: "007-essentials-l27612-living-room-1", kitchen: "007-essentials-l27612-kitchen-1", bedroom: "007-essentials-l27612-primary-bedroom-1", bath: "007-essentials-l27612-primary-bath-1", porch: "007-essentials-l27612-porch" },
  },
  "essentials-l27618": {
    dims: `15'2" × 76'`,
    plans: ["007-claysburg-essentials-l27618-1676h32125-standard-800x220"],
    scenes: { exterior: "Essentials-L-27618-Exterior-2", living: "Essentials-L-27618-Living-Room-1", kitchen: "Essentials-L-27618-Kitchen-3", bedroom: "Essentials-L-27618-Master-Bedroom-4", bath: "Essentials-L-27618-Master-Bath-1" },
  },
  "foundations-2848h32369": {
    plans: [],
    scenes: { living: "Foundations-2848H32369-VS-Living-Room-1", bedroom: "Foundations-2848H32369-VS-Primary-Bedroom", bath: "Foundations-2848H32369-Primary-Bath-2" },
  },
  "foundations-a34426": {
    dims: `26'8" × 44'`,
    plans: ["foundations-a34426-standard-v2"],
    scenes: { living: "Foundation-A34426-Living-Room-3", kitchen: "Foundation-A34426-Kitchen-1", bath: "Foundation-A34426-Primary-Bath-1" },
  },
  "foundations-a34826": {
    dims: `26'8" × 48'`,
    plans: ["Foundations-A34826-main-image"],
  },
  "foundations-f35227": {
    dims: `13'4" × 52'`,
    plans: ["Foundations-F35227-main-image"],
  },
  "foundations-f35625": {
    dims: `13'4" × 56'`,
    plans: ["foundations-f35625-standard"],
  },
  "foundations-f36627": {
    plans: [],
    scenes: { exterior: "foundations-f36627-exterior", living: "foundations-f36627-living-room1", kitchen: "foundations-f36627-kitchen2", bath: "foundations-f36627-master-bath" },
  },
  "foundations-f36628": {
    dims: `13'4" × 66'`,
    plans: ["Foundations-F36628-main-image"],
  },
  "foundations-l36626": {
    dims: `15'2" × 66'`,
    plans: ["Foundations-L36626-main-image"],
  },
  "foundations-l37625": {
    dims: `15'2" × 76'`,
    plans: ["Foundations-L37625-main-image"],
  },
  /* The three A94888 pages share one photo shoot; Champion does not say which length was photographed. */
  "innovative-a94888-48": {
    plans: [],
    scenes: { exterior: "Innovative-A-94888-Exterior-1", living: "Innovative-A-94888-Living-Room-1", kitchen: "Innovative-A-94888-Kitchen-1", bedroom: "Innovative-A-94888-Master-Bedroom-1", bath: "Innovative-A-94888-Master-Bath-1" },
  },
  "innovative-a94888-52": {
    dims: `26'8" × 52'`,
    plans: ["innovative-a-94888-52-standard"],
    scenes: { living: "Innovative-A-94888-Living-Room1", kitchen: "Innovative-A-94888-Kitchen1", bedroom: "Innovative-A-94888-MasterBedroom-1", bath: "Innovative-A-94888-MasterBath-1" },
  },
  "innovative-a94888-56": {
    dims: `26'8" × 56'`,
    plans: ["innovative-a94888-56-standard"],
    scenes: { exterior: "Innovative-A94888-Exterior-1", living: "Innovative-A94888-LivingRoom-1", kitchen: "InnovativeA94888-Kitchen1", bedroom: "Innovative-A94888-MasterBedroom-1", bath: "Innovative-A94888-MasterBath-1" },
  },
  "innovative-a95489": {
    dims: `26'8" × 54'`,
    plans: ["innovative-a95489-standard"],
    scenes: { exterior: "innovative-a95489-elevation" },
  },
  "innovative-a95690": {
    dims: `26'8" × 56'`,
    plans: ["innovative-a95690-standard"],
    scenes: { exterior: "Innovative--A95690-elevation" },
  },
  "odyssey-claysburg": {
    dims: `26'8" × 60'`,
    plans: ["odyssey-2860-standard-claysburg"],
    scenes: { exterior: "Odyssey---Claysburg-Exterior-1", living: "Odyssey---Claysburg-Living-Room-1", kitchen: "Odyssey-Claysburg-Kitchen-5", bedroom: "Odyssey---Claysburg-Master-Bedroom-1", bath: "Odyssey---Claysburg-Master-Bath-1" },
  },
};

const SCENE7 = /https:\/\/s7d9\.scene7\.com\/is\/image\/championhomes\/[^"?'\s<>]+/g;

const atlanticName = (url) => safeDecode(url.split("/").pop() ?? "");

/** One model page, reduced to the facts and the gallery panels. */
function parseAtlanticPage(html, url) {
  const body = html.match(/<body\b[^>]*>/)?.[0] ?? "";
  const attrs = {};
  for (const [, k, v] of body.matchAll(/data-model-([a-z-]+)="([^"]*)"/g)) attrs[k] = strip(v);

  const panels = {};
  const parts = html.split(/id="panel-([a-z0-9-]+)"/);
  for (let i = 1; i < parts.length; i += 2) {
    const chunk = parts[i + 1].split('cmp-gallery-modal__tab-panel"')[0];
    const list = (panels[parts[i]] ??= []);
    for (const m of chunk.matchAll(SCENE7)) if (!list.includes(m[0])) list.push(m[0]);
  }

  const list = html.match(/<ul class="cmp-productdetails__features__list">([\s\S]*?)<\/ul>/)?.[1] ?? "";
  const features = [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)]
    .map(([, li]) => strip(li.replace(/<svg[\s\S]*?<\/svg>/g, "")))
    .filter(Boolean);

  return { url, attrs, panels, features };
}

async function atlanticRecords() {
  const urls = await cached("atlantic/models.json", async () => {
    const res = await fetch(ATLANTIC.sitemap);
    if (!res.ok) throw new Error(`atlantic sitemap: HTTP ${res.status}`);
    const xml = await res.text();
    return [...xml.matchAll(/<loc>([^<]+\/models\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  });
  const out = [];
  for (const url of urls) {
    const slug = url.split("/").pop();
    out.push(
      await cached(`atlantic/${slug}.json`, async () => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
        return parseAtlanticPage(await res.text(), url);
      }),
    );
  }
  return out;
}

const ATLANTIC_SECTIONS = { "Single-Section": "single", "Multi-Section": "double" };

/** One Atlantic page to one catalogue entry, or null when it cannot be read. */
function atlanticEntry(record) {
  const a = record.attrs;
  const slug = record.url.split("/").pop();
  const beds = int(a.beds);
  const baths = Number(a.baths);
  const sqft = int(a.footage);
  if (!a.name || !beds || !Number.isFinite(baths) || !sqft) return null;
  /* Claysburg only: Champion also runs an Atlantic plant in North Carolina. */
  if (!/Claysburg/i.test(a["series-factory-brand"] ?? "")) return null;

  const checked = ATLANTIC_CHECKED[slug];
  const dims = checked?.dims?.match(/^(\d+'(?:\d+")?) × (\d+)'$/);
  const rest = a.series && a.name.startsWith(a.series) ? a.name.slice(a.series.length).trim() : "";

  return {
    slug,
    name: a.name,
    builder: ATLANTIC.builder,
    /* "HUD or MOD" is offered to either code; it is filed as manufactured,
       the code it is built to unless a buyer asks otherwise. */
    construction: a["building-code"] === "MOD" ? "modular" : "manufactured",
    series: a.series || undefined,
    model: /^[A-Z]?\d[\dA-Z-]*$/i.test(rest) ? rest : undefined,
    beds,
    baths,
    sqft,
    sections: checked
      ? ATLANTIC_SECTIONS[a["house-type"]]
      : a["house-type"] === "Single-Section"
        ? "single"
        : undefined,
    widthFt: dims ? ATLANTIC_NOMINAL_WIDTH[dims[1]] : undefined,
    lengthFt: dims ? Number(dims[2]) : undefined,
    dimensions: checked?.dims,
    features: record.features.length
      ? [{ group: "Available features (standard or optional — ask which)", items: record.features }]
      : undefined,
    sourceUrl: record.url,
    _sourceKey: ATLANTIC.key,
    _atlantic: record,
  };
}

const scene7 = async (url, format) => {
  const res = await fetch(`${url}?wid=2000&fmt=${format}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};

/**
 * Atlantic's drawings and photographs, exactly as `ATLANTIC_CHECKED` names
 * them. A name the page no longer carries is reported and skipped, never
 * substituted. Resumable like the rest: a file on disk is not re-fetched.
 */
async function atlanticImages(list) {
  let plans = 0;
  let photos = 0;
  for (const e of list.filter((x) => x._sourceKey === ATLANTIC.key)) {
    const record = e._atlantic;
    const all = Object.values(record.panels).flat();
    const byName = (name) => all.find((u) => atlanticName(u) === name);
    const checked = ATLANTIC_CHECKED[e.slug];
    if (!checked) console.log(`  ? ${e.slug}: not yet checked by eye — add it to ATLANTIC_CHECKED`);

    const planNames = checked?.plans ?? (record.panels["floor-plans"] ?? []).slice(0, 1).map(atlanticName);
    const planFile = path.join(OUT_PLANS, `${e.slug}.webp`);
    if (planNames.length && !existsSync(planFile)) {
      const urls = planNames.map(byName);
      const missing = planNames.filter((_, i) => !urls[i]);
      if (missing.length) console.warn(`  ! ${e.slug}: drawing gone from the page: ${missing.join(", ")}`);
      else {
        const buffers = [];
        for (const u of urls) buffers.push(await scene7(u, "png"));
        await writePlanSheets(buffers, planFile);
        plans++;
      }
    }

    for (const [kind, name] of Object.entries(checked?.scenes ?? {})) {
      const file = path.join(OUT_PHOTOS, e.slug, `${kind}.webp`);
      if (existsSync(file)) continue;
      const url = byName(name);
      if (!url) {
        console.warn(`  ! ${e.slug}/${kind}: ${name} gone from the page`);
        continue;
      }
      await writePhoto(await scene7(url, "jpg&qlt=90"), file);
      photos++;
    }
  }
  console.log(`  Atlantic: ${plans} drawings, ${photos} photographs written`);
}

/* ------------------------------------------------------------------ *
 * Writing the catalogue
 * ------------------------------------------------------------------ */

const lit = (v) => JSON.stringify(v);

/**
 * The scenes a listing declares, read from the photographs really on disk.
 *
 * Derived rather than declared, because a scene without a photograph behind
 * it renders as the "photograph to come" plate — so declaring five scenes for
 * a home with one picture would print four apologies. A home with no
 * photographs at all still declares a single exterior, which is that one
 * honest plate.
 */
function scenesFor(entry) {
  const dir = path.join(OUT_PHOTOS, entry.slug);
  const found = existsSync(dir)
    ? SCENE_ORDER.filter((kind) => existsSync(path.join(dir, `${kind}.webp`)))
    : [];

  if (found.length === 0) {
    return [{ kind: "exterior", caption: `${entry.name} — front elevation` }];
  }
  return found.map((kind) => ({ kind, caption: SCENE_CAPTIONS[kind] }));
}

function serialise(e, hasPlan) {
  const rows = [
    `slug: ${lit(e.slug)}`,
    `name: ${lit(e.name)}`,
    `builder: ${lit(e.builder)}`,
    `construction: ${lit(e.construction)}`,
    e.series && `series: ${lit(e.series)}`,
    e.model && `model: ${lit(e.model)}`,
    `beds: ${e.beds}`,
    `baths: ${e.baths}`,
    `sqft: ${e.sqft}`,
    e.sections && `sections: ${lit(e.sections)}`,
    e.widthFt && `widthFt: ${e.widthFt}`,
    e.lengthFt && `lengthFt: ${e.lengthFt}`,
    e.dimensions && `dimensions: ${lit(e.dimensions)}`,
    e.style && `style: ${lit(e.style)}`,
    hasPlan && `planImage: ${lit(`/photos/plans/${e.slug}.webp`)}`,
    e.story && `story: [${e.story.map(lit).join(", ")}]`,
    e.features &&
      `features: [${e.features
        .map((g) => `{ group: ${lit(g.group)}, items: [${g.items.map(lit).join(", ")}] }`)
        .join(", ")}]`,
    `scenes: [${scenesFor(e)
      .map((s) => `{ kind: ${lit(s.kind)}, caption: ${lit(s.caption)} }`)
      .join(", ")}]`,
    `sourceUrl: ${lit(e.sourceUrl)}`,
  ].filter(Boolean);
  return `  {\n${rows.map((r) => `    ${r},`).join("\n")}\n  },`;
}

async function writeHomes() {
  const { entries: list, skipped } = await entries();

  const header = `/**
 * THE IMPORTED CATALOGUE — GENERATED FILE, DO NOT EDIT BY HAND.
 *
 * Written by \`node scripts/import-manufacturers.mjs homes\` from the three
 * manufacturers NERTO retails. Every figure below was read from the model
 * page named in its \`sourceUrl\` and can be checked against it in one click.
 *
 * Anything a human decides — what is standing on the lot, what is featured,
 * what is sold — is NOT in here. That lives in \`lotState\` in
 * \`lib/homes.ts\`, which is applied over this file, so re-running the import
 * never overwrites it.
 *
 * ${list.length} plans: ${[...SOURCES, ATLANTIC]
   .map((s) => `${list.filter((e) => e._sourceKey === s.key).length} ${s.key}`)
   .join(", ")}.
 *
 * No prices. None of the manufacturers publishes one — a home is quoted on
 * options, site work and delivery distance — so the site says "call for
 * pricing" everywhere a price would go, rather than inventing a figure.
 */
import type { CatalogueEntry } from "./homes";

export const catalogue: CatalogueEntry[] = [
`;

  const body = list
    .map((e) =>
      /* A drawing is claimed when, and only when, the file is really on
         disk — true of Pine Grove's lead image and of whatever Pleasant
         Valley plan drawings `photos` could identify. */
      serialise(e, existsSync(path.join(OUT_PLANS, `${e.slug}.webp`))),
    )
    .join("\n");

  await writeFile(OUT_TS, `${header}${body}\n];\n`);
  console.log(`wrote ${OUT_TS}: ${list.length} plans`);
  if (skipped.length) console.log(`skipped ${skipped.length}:\n  ${skipped.join("\n  ")}`);
}

/* ------------------------------------------------------------------ *
 * Photos
 * ------------------------------------------------------------------ */

async function download(url) {
  const res = await fetch(`${url}?format=1500w`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** A rendering or photograph: cropped to the gallery's 4:3 and web-sized. */
async function writePhoto(buf, file) {
  await mkdir(path.dirname(file), { recursive: true });
  await sharp(buf).resize(1600, 1200, { fit: "cover" }).webp({ quality: 78 }).toFile(file);
}

/**
 * Several sheets of one plan, stacked into a single drawing.
 *
 * `planImage` is one image and a two-storey home is two sheets, so they are
 * joined rather than chosen between: the ground floor alone would be a
 * drawing of a three-bedroom house with no bedrooms in it.
 */
async function writePlanSheets(buffers, file) {
  if (buffers.length === 1) return writePlan(buffers[0], file);

  const WIDTH = 1600;
  const GAP = 48;
  const sheets = [];
  for (const buf of buffers) {
    sheets.push(
      await sharp(buf)
        .resize(WIDTH, null, { fit: "inside" })
        .flatten({ background: "#ffffff" })
        .toBuffer({ resolveWithObject: true }),
    );
  }

  const height = sheets.reduce((sum, s) => sum + s.info.height, 0) + GAP * (sheets.length - 1);

  let top = 0;
  const composite = [];
  for (const sheet of sheets) {
    composite.push({
      input: sheet.data,
      left: Math.round((WIDTH - sheet.info.width) / 2),
      top,
    });
    top += sheet.info.height + GAP;
  }

  await mkdir(path.dirname(file), { recursive: true });
  await sharp({ create: { width: WIDTH, height, channels: 3, background: "#ffffff" } })
    .composite(composite)
    .webp({ quality: 82 })
    .toFile(file);
}

/** A floor-plan drawing: never cropped, and kept on white rather than filled. */
async function writePlan(buf, file) {
  await mkdir(path.dirname(file), { recursive: true });
  await sharp(buf)
    .resize(1600, 1200, { fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .webp({ quality: 82 })
    .toFile(file);
}

/**
 * Every photograph on a gallery page, in page order, with its filename.
 *
 * Squarespace emits each gallery image twice (once for the lightbox), so the
 * list is de-duplicated on URL while keeping first-seen order — order is the
 * only signal in a shoot whose filenames are camera serials.
 */
async function galleryImages(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();

  const seen = new Map();
  for (const m of html.matchAll(
    /<img\b[^>]*?(?:data-src|src)="(https:\/\/images\.squarespace-cdn\.com\/content\/v1\/[^"?]+)"[^>]*>/g,
  )) {
    const url = m[1];
    if (/favicon|logo/i.test(url)) continue;
    const alt = m[0].match(/\balt="([^"]*)"/)?.[1] ?? "";
    /* Keep the richer alt if the second copy of the image carries one. */
    if (!seen.has(url) || (!seen.get(url).alt && alt)) seen.set(url, { url, alt });
  }
  return [...seen.values()];
}

/** Gallery pages on Pine Grove's site, from its sitemap. */
async function galleryUrls() {
  return cached("galleries.json", async () => {
    const res = await fetch(SITEMAP);
    if (!res.ok) throw new Error(`sitemap: HTTP ${res.status}`);
    const xml = await res.text();
    return [...xml.matchAll(/<loc>([^<]*gallery[^<]*)<\/loc>/gi)].map((m) => m[1]);
  });
}

/**
 * Pair each Pine Grove listing with its gallery, newest shoot first.
 *
 * A gallery that matches no listing is ignored rather than forced onto the
 * nearest model — Pine Grove keeps shoots for plans it has since dropped, and
 * those are not homes NERTO can sell.
 */
async function matchGalleries(list) {
  const byKey = new Map();
  for (const url of await galleryUrls()) {
    const slug = url.split("/").pop();
    const key = galleryKey(slug);
    if (!key) continue;
    const id = `${key.netr}:${key.prefix}:${key.digits}`;
    const year = galleryYear(slug);
    if (!byKey.has(id) || byKey.get(id).year < year) byKey.set(id, { url, year });
  }

  const pairs = [];
  for (const entry of list) {
    /* Pine Grove's galleries are Pine Grove's: never matched to another builder. */
    if (!entry._sourceKey.startsWith("pg-")) continue;
    const key = galleryKey(entry.slug);
    if (!key) continue;
    /* Exact prefix first; then allow a gallery that omitted the letter
       prefix ("netr3157" for "netr-g-3157"), which Pine Grove sometimes does.
       The NETR flag is never relaxed. */
    const hit =
      byKey.get(`${key.netr}:${key.prefix}:${key.digits}`) ??
      byKey.get(`${key.netr}::${key.digits}`);
    if (hit) pairs.push({ entry, url: hit.url, digits: key.digits });
  }
  return pairs;
}

/* ------------------------------------------------------------------ *
 * Pleasant Valley's floor-plan drawings
 *
 * Pleasant Valley leads each model with an exterior rendering, not with the
 * plan, so the plan — where the model page carries one — is further down the
 * page: another image in the item's gallery, or one dropped into the body
 * copy. The collection listing does not carry those, so each model page is
 * read on its own (and cached like everything else here).
 *
 * Which of those images IS the plan is decided by the filename and nothing
 * else. Squarespace keeps the uploaded filename in the URL, and Pleasant
 * Valley's drawings are named for what they are — "…-floor-plan.jpg",
 * "…-FP.png". An image that does not say so is left alone: publishing an
 * interior rendering captioned as a floor plan would be worse than
 * publishing no plan at all, which the listing page already handles.
 *
 * Some models publish the plan only as a PDF. Those are counted and reported,
 * never converted — a PDF is not an image and guessing at a page of one is
 * how you end up with a blank plate.
 * ------------------------------------------------------------------ */

const CDN = "images.squarespace-cdn.com";

/**
 * Filenames that say, in the manufacturer's own words, "this is the plan".
 *
 * Squarespace writes a space in an uploaded filename as `+`, not `%20`, so
 * `+` belongs in every separator class here. Leaving it out is not a near
 * miss: it silently cost 5 plans — "Fillmore+Floor+Plan.jpg" says floor plan
 * as plainly as a filename can, and was read as saying nothing.
 */
const PLAN_NAME = /floor[\s._%+-]*plan|[-_/]fp[-_.\d]|[-_]fp$|[-_.]plan[-_.]/i;

const saysPlan = (image) =>
  PLAN_NAME.test(safeDecode(image.url)) || PLAN_NAME.test(image.alt ?? "");

function safeDecode(url) {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}

/** A filename as a comparable name: `Cape+Verde+II+First+Floor.jpg` → `cape-verde-ii-first-floor`. */
function normalise(filename) {
  return filename
    .replace(/\.[a-z0-9]+$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Which sheet of the plan an image is, for the models that name their
 * drawings after the home rather than after the drawing.
 *
 * Pleasant Valley's two-storey plans are published a floor at a time —
 * `waverly-1.png` and `waverly-2.png`, `Cape+Verde+II+First+Floor.jpg` — and
 * its ADUs as `Denali+ADU+Final.jpg`. None of those names contains the words
 * "floor plan", so the rule is structural instead: the filename must be the
 * MODEL'S OWN NAME followed by a sheet marker, and that name must be one the
 * model's slug contains.
 *
 * The slug condition is the whole safety of it, and it was arrived at by
 * looking at the images rather than by reasoning about the names:
 *
 *   `plymouth-kit-1.png` is a rendering of the KITCHEN, and it ends in `-1`.
 *   Its base, "plymouth-kit", is not inside the slug `cape-plymouth-ii`, so
 *   it is rejected — where any rule that read the trailing `-1` alone would
 *   have published a picture of some cabinets as a floor plan.
 *
 *   `aspendale-01.jpg` is the EXTERIOR rendering. The marker is `1`-`9` with
 *   no leading zero for exactly that reason: `01` is how this manufacturer
 *   numbers photographs, `-1` is how it numbers plan sheets.
 */
const SHEET_ORDER = {
  final: 0,
  "first-floor": 1,
  "1st-floor": 1,
  "second-floor": 2,
  "2nd-floor": 2,
};

/* `big-bend-1-2.jpg` is one sheet drawing both the I and the II, which is how
   the ADU pages publish a pair; it sorts with the first. */
const SHEET_MARKER =
  /^(.+?)-((?:[1-9](?:-[1-9])*)|first-floor|1st-floor|second-floor|2nd-floor|final)$/;

function sheetOf(image, slug) {
  const name = normalise(safeDecode(image.url).split("/").pop() ?? "");
  const m = name.match(SHEET_MARKER);
  if (!m) return undefined;
  const [, base, marker] = m;
  /* The name has to be the model's, not a room's. */
  if (!base || !slug.includes(base)) return undefined;
  return SHEET_ORDER[marker] ?? Number(marker.split("-")[0]);
}

/** Every CDN image a model page record carries, in page order, de-duplicated. */
function itemImages(item) {
  const seen = new Map();
  const push = (url, alt) => {
    if (typeof url !== "string" || !url.includes(CDN)) return;
    const bare = url.split("?")[0];
    if (!seen.has(bare)) seen.set(bare, { url: bare, alt: alt ?? "" });
  };

  push(item.assetUrl, item.filename ?? item.title);
  for (const child of item.items ?? []) push(child.assetUrl, child.filename ?? child.title);
  for (const m of String(item.body ?? "").matchAll(
    /https:\/\/images\.squarespace-cdn\.com\/content\/v1\/[^"'?\s<>\\]+/g,
  )) {
    push(m[0], "");
  }
  return [...seen.values()];
}

/**
 * Plans read by eye, where the manufacturer's own filename says nothing.
 *
 * The equivalent of `ON_LOT_SCENES` above, and used as sparingly: one entry,
 * because one model publishes its plan as page two of a sales sheet. The
 * drawing on that page is Knox's own — 44' x 27'5", which is the 1,205 sq ft
 * the listing claims — and no rule about filenames could have known it.
 */
const PLAN_BY_HAND = {
  knox: "knox-sales-sheet-page-2",
};

/**
 * Every image on a model page that is a sheet of its floor plan, in the order
 * the sheets go: ground floor first.
 *
 * A page that names a drawing outright settles it; only the pages that do not
 * are read structurally, so the looser rule can never override a plain one.
 */
function planSheets(item, slug) {
  const images = itemImages(item);

  const byHand = PLAN_BY_HAND[slug];
  if (byHand) {
    const hit = images.find(
      (i) => normalise(safeDecode(i.url).split("/").pop() ?? "") === byHand,
    );
    if (hit) return [hit];
  }

  const named = images.filter(saysPlan);
  if (named.length) return named;

  const sheets = [];
  for (const image of images) {
    const order = sheetOf(image, slug);
    if (order !== undefined) sheets.push({ ...image, order });
  }
  return sheets.sort((a, b) => a.order - b.order);
}

/** The model page's own record, which carries the gallery the listing lacks. */
async function pvItem(entry) {
  return cached(`pv-model/${entry.slug}.json`, async () => {
    const res = await fetch(`${entry.sourceUrl}?format=json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.item ?? body;
  });
}

/** Does the page link a plan we cannot read — a PDF rather than an image? */
const linksPlanPdf = (item) =>
  [...String(item.body ?? "").matchAll(/href="([^"]+\.pdf)"/gi)].some(([, href]) =>
    PLAN_NAME.test(safeDecode(href)),
  );

/**
 * Import the plan drawing for every Pleasant Valley model that publishes one.
 *
 * Resumable in the same way as the rest of `photos`: a drawing already on
 * disk is never re-fetched, so delete the file to force a refresh.
 */
async function pvPlans(list) {
  const pv = list.filter((e) => e._sourceKey === "pv");
  let written = 0;
  let stacked = 0;
  let already = 0;
  let pdfOnly = 0;
  let none = 0;

  for (const entry of pv) {
    const file = path.join(OUT_PLANS, `${entry.slug}.webp`);
    if (existsSync(file)) {
      already++;
      continue;
    }
    try {
      const item = await pvItem(entry);
      const images = itemImages(item);
      const sheets = planSheets(item, entry.slug);
      if (sheets.length === 0) {
        if (linksPlanPdf(item)) pdfOnly++;
        else none++;
        /* What was on the page and rejected, so a model that turns out to
           publish its plan under a name this does not know is visible in the
           log rather than silently absent. */
        console.log(
          `  ? ${entry.slug}: ${
            images.map((i) => safeDecode(i.url).split("/").pop()).join(", ") || "no images"
          }${linksPlanPdf(item) ? " [plan PDF]" : ""}`,
        );
        continue;
      }
      const buffers = [];
      for (const sheet of sheets) buffers.push(await download(sheet.url));
      await writePlanSheets(buffers, file);
      written++;
      if (buffers.length > 1) stacked++;
    } catch (err) {
      console.warn(`  ! plan ${entry.slug}: ${err.message}`);
    }
  }

  console.log(
    `  Pleasant Valley plans: ${written} written (${stacked} of them several ` +
      `sheets stacked into one), ${already} already on disk, ` +
      `${pdfOnly} published as PDF only, ${none} with no drawing on the page`,
  );
}

async function photos() {
  const { entries: list } = await entries();
  let plans = 0;
  let exteriors = 0;

  for (const e of list.filter((x) => x._sourceKey !== ATLANTIC.key)) {
    /* Resumable: an image already on disk is never re-fetched, so a run that
       dies half way through picks up where it stopped. Delete the file to
       force a refresh. */
    const target =
      e._sourceKey === "pv"
        ? path.join(OUT_PHOTOS, e.slug, "exterior.webp")
        : path.join(OUT_PLANS, `${e.slug}.webp`);
    if (existsSync(target)) {
      if (e._sourceKey === "pv") exteriors++;
      else plans++;
      continue;
    }
    try {
      const buf = await download(e._asset);
      if (e._sourceKey === "pv") {
        /* An exterior rendering — the home's cover image. */
        await writePhoto(buf, path.join(OUT_PHOTOS, e.slug, "exterior.webp"));
        exteriors++;
      } else {
        /* A floor-plan drawing — kept as a drawing, in its own directory. */
        await writePlan(buf, path.join(OUT_PLANS, `${e.slug}.webp`));
        plans++;
      }
    } catch (err) {
      console.warn(`  ! ${e.slug}: ${err.message}`);
    }
  }
  console.log(`${exteriors} exterior renderings, ${plans} floor-plan drawings`);

  await pvPlans(list);
  await galleries(list);
  await atlanticImages(list);
}

/**
 * Pine Grove's model-home photography, matched to the plans NERTO sells.
 *
 * Three grades of source, handled differently because they carry different
 * amounts of truth:
 *
 *   Hand-tagged (`ON_LOT_SCENES`) wins outright.
 *   Named rooms in the filename are classified exactly, one photograph per
 *   scene, first match wins so the opening shot of a room is the one used.
 *   Camera serials say nothing about the room, so only the first photograph
 *   is taken, as the exterior — every shoot in this catalogue opens on the
 *   front of the house, and inventing a caption for the rest would be
 *   labelling a picture we have not looked at.
 */
async function galleries(list) {
  const pairs = await matchGalleries(list);
  console.log(`${pairs.length} of ${list.length} plans have a Pine Grove gallery`);

  let tagged = 0;
  let firstOnly = 0;
  let rejected = 0;
  let written = 0;

  for (const { entry, url, digits } of pairs) {
    try {
      const images = await cached(
        `gallery/${entry.slug}.json`,
        async () => await galleryImages(url),
      );
      if (images.length === 0) continue;

      if (!verifyGallery(images, digits)) {
        console.warn(`  ! ${entry.slug}: ${url} pictures another model — skipped`);
        rejected++;
        continue;
      }

      /* Which image fills which scene. */
      const chosen = {};
      const manual = ON_LOT_SCENES[entry.slug];
      if (manual) {
        for (const [kind, i] of Object.entries(manual)) if (images[i]) chosen[kind] = images[i];
        tagged++;
      } else {
        for (const image of images) {
          const kind = sceneOf(image.alt);
          if (kind && !chosen[kind]) chosen[kind] = image;
        }
        if (Object.keys(chosen).length > 0) {
          tagged++;
        } else {
          chosen.exterior = images[0];
          firstOnly++;
        }
      }

      for (const [kind, image] of Object.entries(chosen)) {
        const file = path.join(OUT_PHOTOS, entry.slug, `${kind}.webp`);
        if (existsSync(file)) continue;
        await writePhoto(await download(image.url), file);
        written++;
      }

      /* The whole shoot, cached small, so a human can re-tag it by eye and
         write the result into ON_LOT_SCENES. Opt-in (`photos --sheets`)
         because it is another ~1,800 downloads for something only wanted
         when somebody is actually re-tagging. */
      if (WANT_SHEETS) {
        for (const [i, image] of images.slice(0, 24).entries()) {
          const file = path.join(
            CACHE,
            "gallery",
            entry.slug,
            `${String(i).padStart(2, "0")}.webp`,
          );
          if (existsSync(file)) continue;
          await mkdir(path.dirname(file), { recursive: true });
          await sharp(await download(image.url)).resize(900).webp({ quality: 70 }).toFile(file);
        }
      }
    } catch (err) {
      console.warn(`  ! gallery ${entry.slug}: ${err.message}`);
    }
  }

  console.log(
    `  ${tagged} galleries scene-tagged, ${firstOnly} exterior-only, ` +
      `${rejected} rejected as another model, ${written} photographs written`,
  );
}

/* ------------------------------------------------------------------ */

/**
 * The images on every Pleasant Valley model page that published no plan this
 * could name — written small, into `.review/plans/<slug>/`, for somebody to
 * look at.
 *
 * This exists because the filename rule above can only be widened honestly by
 * looking: `waverly-1.png` might be the upstairs plan or it might be a
 * photograph of the kitchen, and the name does not say. Nothing here is
 * published; `.review/` is not read by the site.
 */
async function candidates() {
  const { entries: list } = await entries();
  let models = 0;
  let images = 0;

  for (const entry of list.filter((e) => e._sourceKey === "pv")) {
    let item;
    try {
      item = await pvItem(entry);
    } catch (err) {
      console.warn(`  ! ${entry.slug}: ${err.message}`);
      continue;
    }
    const found = itemImages(item);
    if (planSheets(item, entry.slug).length) continue;

    models++;
    for (const [i, image] of found.slice(0, 4).entries()) {
      const name = safeDecode(image.url).split("/").pop().replace(/[^\w.-]+/g, "-");
      const file = path.join(".review/plans", entry.slug, `${i}-${name}.webp`);
      if (existsSync(file)) continue;
      try {
        await mkdir(path.dirname(file), { recursive: true });
        await sharp(await download(image.url)).resize(1000).webp({ quality: 70 }).toFile(file);
        images++;
      } catch (err) {
        console.warn(`  ! ${entry.slug} ${name}: ${err.message}`);
      }
    }
  }
  console.log(`wrote ${images} candidate images from ${models} model pages into .review/plans/`);
}

/**
 * The photo manifest for imported homes, read off what is actually on disk.
 *
 * Generated rather than hand-written because there are hundreds of keys and
 * because a key without a file behind it renders the "photograph to come"
 * plate — so the manifest must never claim more than `public/` holds. Page
 * heroes and one-offs stay hand-written in `lib/photos.ts`.
 */
async function writeManifest() {
  const { entries: list } = await entries();
  const rows = [];
  for (const e of list) {
    const dir = path.join(OUT_PHOTOS, e.slug);
    if (!existsSync(dir)) continue;
    for (const kind of SCENE_ORDER) {
      if (existsSync(path.join(dir, `${kind}.webp`)))
        rows.push(`  ${lit(`${e.slug}/${kind}`)}: ${lit(`/photos/homes/${e.slug}/${kind}.webp`)},`);
    }
  }
  const header = `/**
 * PHOTOGRAPHS OF IMPORTED HOMES — GENERATED FILE, DO NOT EDIT BY HAND.
 *
 * Written by \`node scripts/import-manufacturers.mjs manifest\` from what is
 * really in \`public/photos/homes/\`, so a key here always has a file behind
 * it. Page heroes and one-off images are hand-written in \`lib/photos.ts\`.
 *
 * ${rows.length} photographs. Three kinds, and they are not equally true:
 *
 *   Pleasant Valley's exterior RENDERINGS, one per modular plan. A rendering
 *   is a drawing of a house that has not been built on your lot yet.
 *
 *   Pine Grove's photographs of the four models NERTO keeps on its lot —
 *   photographs of that model at Pine Grove, not of the particular house on
 *   River Road.
 *
 *   Atlantic Homes' photographs and exterior renderings, as Champion
 *   publishes them on each model page, every one checked by eye against the
 *   model it is filed under (\`ATLANTIC_CHECKED\` in the import script). Some
 *   interiors are virtually staged; that is how Atlantic publishes them.
 *
 * None is a photograph of NERTO's yard. Photograph the lot, drop the files
 * in over these, and delete the photography note in
 * \`components/site-footer.tsx\`.
 */

export const importedPhotos: Record<string, string> = {
`;
  await writeFile("lib/photos.generated.ts", `${header}${rows.join("\n")}\n};\n`);
  console.log(`wrote lib/photos.generated.ts: ${rows.length} photographs`);
}

const command = process.argv[2];
if (command === "fetch") {
  for (const s of SOURCES) console.log(s.key, (await collection(s)).length);
} else if (command === "homes") {
  await writeHomes();
} else if (command === "photos") {
  await photos();
} else if (command === "manifest") {
  await writeManifest();
} else if (command === "candidates") {
  await candidates();
} else {
  console.error("usage: import-manufacturers.mjs fetch|homes|photos|manifest|candidates");
  process.exit(1);
}
