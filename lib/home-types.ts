/**
 * The four "homes by type" pages — /modular-homes, /single-wide-homes,
 * /double-wide-homes and /tiny-homes.
 *
 * They exist for two reasons. First, they are the pages a Maine buyer's
 * search should land on: "modular homes maine", "double wide mobile homes for
 * sale maine", "tiny homes for sale maine" were all landing on the home page,
 * which answers none of them directly. Second, `/listings` builds its grid in
 * the browser, so a crawler that does not run the script sees six homes out
 * of four hundred. These pages are rendered on the server and link every
 * plan in their bucket, which is how Google finds the rest of the catalogue.
 *
 * Every sentence below is a fact the site already states elsewhere — in
 * `lib/faq.ts`, `lib/market.ts` or `sizeCategoryDescriptions` — not a new
 * claim. Edit them there first if they change.
 */
import type { SizeCategory } from "./homes";

export type HomeTypePage = {
  /** URL segment, with no leading slash. */
  path: string;
  bucket: SizeCategory;
  /** The <title>, before " | NERTO Homes". */
  title: string;
  description: string;
  /** The H1. */
  heading: string;
  /** Breadcrumb and link label. */
  label: string;
  intro: string[];
  /** Indices into `faq` to show at the foot, in order. */
  faqIndices: number[];
};

export const homeTypePages: HomeTypePage[] = [
  {
    path: "modular-homes",
    bucket: "modular",
    title: "Modular Homes for Sale in Maine",
    description:
      "Modular home plans from NERTO Homes in Chelsea, Maine — built to the state building code, inspected as a house and financed like one. Delivery, site work and setup handled.",
    heading: "Modular homes for sale in Maine",
    label: "Modular homes",
    intro: [
      "A modular home goes together in a factory but answers to the code a stick-built house does — Maine's building code, MUBEC — and the town's code officer inspects it like any other house once it is set. The bank sees a house too: it appraises as real property and takes an ordinary mortgage.",
      "Every modular plan here is built to order for you. Choose the plan and we coordinate the rest — permits, site work, delivery and the set.",
    ],
    faqIndices: [1, 2, 6],
  },
  {
    path: "single-wide-homes",
    bucket: "single",
    title: "Single-Wide Mobile Homes for Sale in Maine",
    description:
      "Single-wide manufactured (mobile) homes from NERTO Homes in Chelsea, Maine — one section, delivered whole and set on your site. Floor plans, sizes and specs.",
    heading: "Single-wide mobile homes for sale in Maine",
    label: "Single-wide homes",
    intro: [
      "A single-wide arrives in one piece and is set on your site. Every single-wide we sell is a manufactured home — built to the federal HUD Code with the certification label to prove it — which is what most people in Maine still call a mobile home.",
      "Set on a permanent foundation on land you own, and titled with the land, a single-wide can be financed with a conventional, FHA, VA or USDA mortgage. Which of those your parcel allows is the first thing to settle, before the floor plan.",
    ],
    faqIndices: [0, 3, 6],
  },
  {
    path: "double-wide-homes",
    bucket: "double",
    title: "Double-Wide Mobile Homes for Sale in Maine",
    description:
      "Double-wide manufactured homes from NERTO Homes in Chelsea, Maine — two sections joined on site, the most common home we set. Floor plans, sizes and specs.",
    heading: "Double-wide mobile homes for sale in Maine",
    label: "Double-wide homes",
    intro: [
      "A double-wide comes down the road in two halves and is joined on your foundation — it is the home we set more than any other. Each one is a HUD-code manufactured home, and on a permanent foundation with a site-built porch it is generally hard to tell from a site-built ranch.",
      "Here in Maine, the coldest of HUD's insulation zones, the roof-load rating matters more than the wind rating. Every home's data plate lists both, and we will send you a photo of it for any plan you are weighing.",
    ],
    faqIndices: [5, 3, 7],
  },
  {
    path: "tiny-homes",
    bucket: "tiny",
    title: "Tiny Homes for Sale in Maine",
    description:
      "Tiny homes under 800 square feet from NERTO Homes in Chelsea, Maine — on one section, delivered and set on your site. Floor plans, sizes and specs.",
    heading: "Tiny homes for sale in Maine",
    label: "Tiny homes",
    intro: [
      "Everything on this page is under 800 square feet and comes as a single section, finished in the factory and delivered in one piece.",
      "Before you pick one, check what your town allows: zoning, any minimum-size covenant in your deed, a road a delivery truck can get down, and power, water and septic. Send us the parcel and we will go through it with you first.",
    ],
    faqIndices: [6, 0, 2],
  },
];

export function homeTypePage(bucket: SizeCategory): HomeTypePage {
  const page = homeTypePages.find((p) => p.bucket === bucket);
  if (!page) throw new Error(`No home-type page for ${bucket}`);
  return page;
}
