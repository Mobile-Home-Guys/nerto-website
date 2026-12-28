import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HomeCustomizer } from "@/components/home-customizer";
import { Container, Icon } from "@/components/ui";
import { customizerFor, customizerSlugs, materialsFor, previewsWithAi } from "@/lib/customizer";
import { aiPreviewOn } from "@/lib/customizer/ai";
import { factoryLineFor } from "@/lib/customizer/factory";
import { bareName } from "@/lib/customizer/journey";
import { optionGroupsFor } from "@/lib/customizer/options";
import { num } from "@/lib/format";
import { getListing } from "@/lib/homes";
import { site } from "@/lib/site";

/*
 * /listings/<slug>/customize — only for the homes with a spec in
 * scripts/customizer/. Every other slug is a 404, which is why
 * `dynamicParams` is off: the list is the generated regions file.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return customizerSlugs()
    .filter((slug) => getListing(slug))
    .map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/listings/[slug]/customize">): Promise<Metadata> {
  const { slug } = await props.params;
  const listing = getListing(slug);
  if (!listing || !customizerFor(slug)) return { title: "Home not found" };
  const title = `Design your ${bareName(listing.name)}`;
  const description = `Pick the colors for the ${bareName(listing.name)} on its real photographs — ${listing.beds} bed, ${listing.baths} bath, ${num(listing.sqft)} sq ft — then send the build to ${site.name} for a quote.`;
  return {
    title,
    description,
    alternates: { canonical: `/listings/${slug}/customize` },
    openGraph: { title: `${title} · ${site.short}`, description, url: `/listings/${slug}/customize` },
  };
}

export default async function CustomizePage(props: PageProps<"/listings/[slug]/customize">) {
  const { slug } = await props.params;
  const listing = getListing(slug);
  const photos = customizerFor(slug);
  if (!listing || !photos) notFound();

  const groups = materialsFor(photos, factoryLineFor(listing), { multiSection: listing.sections !== undefined && listing.sections !== "single" });
  const name = bareName(listing.name);

  return (
    <>
      {/* On a phone the designer covers the screen and says its own name; this band only shows on a wide screen. */}
      <h1 className="sr-only lg:hidden">Design your {name}</h1>
      <Container className="hidden pb-6 pt-6 lg:block">
        <Link
          href={`/listings/${listing.slug}`}
          className="inline-flex items-center gap-1.5 font-sans text-[0.9375rem] font-bold text-muted transition-colors hover:text-ink"
        >
          <Icon.Arrow className="size-4 rotate-180" />
          Back to the {name}
        </Link>
        <h2 className="mt-3 font-display text-[2rem] leading-tight text-ink">Design your {name}</h2>
        <p className="mt-2 max-w-2xl font-sans text-[1rem] leading-relaxed text-muted">
          Pick your colors on real photos of this home. When you&rsquo;re done, {site.name} calls you with a price.
        </p>
      </Container>

      <Container className="pb-12 lg:pb-16">
        <HomeCustomizer
          slug={listing.slug}
          name={name}
          photos={photos}
          groups={groups}
          options={optionGroupsFor(listing)}
          basePrice={listing.price}
          /* Homes with cut-outs repaint at once, as Tulsa's do; the AI is only for homes without them. */
          ai={aiPreviewOn() && previewsWithAi(slug)}
        />
      </Container>
    </>
  );
}
