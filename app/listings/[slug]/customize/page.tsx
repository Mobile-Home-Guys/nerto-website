import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HomeCustomizer, type StagePhoto } from "@/components/home-customizer";
import { Container, Icon } from "@/components/ui";
import { customizableListings, paletteFor } from "@/lib/customizer";
import { getListing } from "@/lib/homes";
import { num } from "@/lib/format";
import { photoFor } from "@/lib/photos";
import { site } from "@/lib/site";

/*
 * /listings/<slug>/customize — for every home whose manufacturer's décor
 * guide is in `lib/customizer`. Any other slug is a 404, which is why
 * `dynamicParams` is off.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return customizableListings().map((l) => ({ slug: l.slug }));
}

export async function generateMetadata(
  props: PageProps<"/listings/[slug]/customize">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const listing = getListing(slug);
  if (!listing || !paletteFor(listing)) return { title: "Home not found" };
  const title = `Design your ${listing.name}`;
  const description = `Pick the siding, cabinets, counters, floors and walls for the ${listing.name} — ${listing.beds} bed, ${listing.baths} bath, ${num(listing.sqft)} sq ft — from ${listing.builder}'s own décor guide, then send it to ${site.name} for a price.`;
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
  const palette = listing && paletteFor(listing);
  if (!listing || !palette) notFound();

  /* The home's own photographs, by room, so each step shows the room it is
     about. A room the manufacturer did not photograph falls back to the
     exterior, then to whatever photograph the home has. */
  const photos: StagePhoto[] = listing.scenes
    .map((scene) => ({ kind: scene.kind, caption: scene.caption, src: photoFor(`${listing.slug}/${scene.kind}`) }))
    .filter((p): p is StagePhoto => !!p.src);

  return (
    <>
      <Container className="pb-4 pt-6 lg:pb-6">
        <Link
          href={`/listings/${listing.slug}`}
          className="inline-flex items-center gap-1.5 text-[0.9rem] font-medium text-muted transition-colors hover:text-ink"
        >
          <Icon.Arrow className="size-4 rotate-180" />
          Back to the {listing.name}
        </Link>
        <h1 className="mt-3 font-display text-[2rem] leading-tight tracking-tight text-ink sm:text-[2.4rem]">
          Design your {listing.name}
        </h1>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted">
          Pick your finishes room by room from {listing.builder}&rsquo;s own décor guide. When you&rsquo;re done, send it
          to us and we&rsquo;ll call you with a price on the home as you designed it.
        </p>
      </Container>

      <Container className="pb-16">
        <HomeCustomizer
          slug={listing.slug}
          name={listing.name}
          builder={listing.builder ?? ""}
          palette={palette}
          photos={photos}
          planImage={listing.planImage}
        />
      </Container>
    </>
  );
}
