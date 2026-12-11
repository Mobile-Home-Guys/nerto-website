/**
 * Structured data and search-result wording, in one place.
 *
 * Every fact below comes from `lib/site.ts`, `lib/land/geo.ts` or the
 * business's own published profiles. Nothing is inferred: a missing fact is
 * a missing property, never a guess. Google reads this block to tie the site
 * to the Google Business Profile, Apple Maps, Facebook and Yelp listings, so
 * the name, address and phone here have to match them exactly.
 */
import { HQ } from "./land/geo";
import { sizeCategoryOf, type Listing } from "./homes";
import { site } from "./site";

/**
 * NERTO's own profiles elsewhere — the business's listings, not anyone
 * reviewing it. Each URL was read from the listing itself (BrightLocal's
 * citation report, Dec 2026). Add one only after confirming it is NERTO's.
 */
export const profiles: string[] = [
  "https://maps.google.com/?cid=13338600353199836517",
  "https://maps.apple.com/place?auid=7090676612562077230",
  "https://www.facebook.com/NewEnglandRentToOwn/",
  "https://www.yelp.com/biz/new-england-rent-to-own-chelsea",
];

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/** "8:30 AM – 6:00 PM" → ["08:30", "18:00"]; "Closed" → undefined. */
function parseHours(range: string): [string, string] | undefined {
  const m = range.match(/(\d{1,2}):(\d{2})\s*(AM|PM)\s*[–-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return undefined;
  const to24 = (h: string, min: string, ap: string) => {
    let hour = Number(h) % 12;
    if (ap.toUpperCase() === "PM") hour += 12;
    return `${String(hour).padStart(2, "0")}:${min}`;
  };
  return [to24(m[1], m[2], m[3]), to24(m[4], m[5], m[6])];
}

function openingHours() {
  const days = site.hoursByDay ?? [];
  return days
    .filter((d) => DAY_NAMES.includes(d.day))
    .map((d) => ({ day: d.day, range: parseHours(d.hours) }))
    .filter((d): d is { day: string; range: [string, string] } => Boolean(d.range))
    .map((d) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${d.day}`,
      opens: d.range[0],
      closes: d.range[1],
    }));
}

/** The business itself, on every page. */
export function businessJsonLd() {
  const hours = openingHours();
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "HomeAndConstructionBusiness"],
    "@id": `${site.url}/#business`,
    name: site.name,
    alternateName: "New England Rent To Own, LLC",
    description: site.description,
    url: site.url,
    logo: `${site.url}/logo.png`,
    image: `${site.url}/opengraph-image`,
    telephone: site.phone,
    email: site.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: site.address.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: HQ.lat, longitude: HQ.lon },
    areaServed: { "@type": "State", name: site.stateName },
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    sameAs: profiles,
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${site.url}/#website`,
    name: site.name,
    url: site.url,
    publisher: { "@id": `${site.url}/#business` },
  };
}

/** A breadcrumb trail as structured data. Paths are site-relative. */
export function breadcrumbJsonLd(trail: { href: string; label: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: b.label,
      item: `${site.url}${b.href === "/" ? "" : b.href}`,
    })),
  };
}

/**
 * What kind of home this is, as a searcher would type it. Construction wins
 * over width for the same reason it does in `sizeCategoryOf`: a modular is
 * a build standard, not a width.
 */
export function homeTypeWords(listing: Listing): string {
  switch (sizeCategoryOf(listing)) {
    case "modular":
      return "Modular Home";
    case "tiny":
      return "Tiny Home";
    case "single":
      return "Single-Wide Home";
    case "double":
      return "Double-Wide Home";
    case "triple":
      return "Triple-Wide Home";
  }
}

/** One inline JSON-LD block. */
export function jsonLdScript(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
