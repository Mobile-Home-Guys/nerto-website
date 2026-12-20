/**
 * Every home's designer, as JSON for the bake: for each photo and surface,
 * the finishes a buyer can pick, with their colour, swatch and product.
 *
 *     npx tsx scripts/customizer-finishes.mts > /tmp/finishes.json
 */
import { customizerFor, customizerSlugs, materialsFor } from "../lib/customizer";
import { factoryLineFor } from "../lib/customizer/factory";
import { getListing } from "../lib/homes";

const out: Record<string, unknown> = {};
for (const slug of customizerSlugs()) {
  const listing = getListing(slug);
  const photos = customizerFor(slug);
  if (!listing || !photos) continue;
  const groups = materialsFor(photos, factoryLineFor(listing), {
    multiSection: listing.sections !== undefined && listing.sections !== "single",
  });
  out[slug] = {
    name: [listing.series, listing.name].filter(Boolean).join(" "),
    line: factoryLineFor(listing)?.name ?? null,
    photos: Object.fromEntries(
      Object.entries(photos).map(([key, p]) => [
        key,
        {
          src: p.src,
          caption: p.caption,
          width: p.width,
          height: p.height,
          regions: Object.fromEntries(
            Object.entries(p.regions).map(([m, r]) => {
              const g = groups.find((x) => x.material === m);
              return [
                m,
                {
                  mask: r.mask,
                  asBuilt: r.asBuilt,
                  label: g?.label ?? m,
                  finishes: (g?.finishes ?? [])
                    .filter((f) => f.id !== "as-built")
                    .map((f) => ({ id: f.id, label: f.label, color: f.color ?? null, swatch: f.swatch ?? null, product: f.product ?? null, source: f.source ?? null })),
                },
              ];
            }),
          ),
        },
      ]),
    ),
  };
}
process.stdout.write(JSON.stringify(out, null, 1));
