import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DesignStudio } from "@/components/customiser/design-studio";
import { Container, Eyebrow } from "@/components/ui";
import { getListing } from "@/lib/homes";
import { pages } from "@/lib/page-config";
import { planSpec } from "@/lib/customiser/plan";
import { scenesFor } from "@/lib/customiser/photo";

/**
 * The home designer for one Pine Grove plan.
 *
 * Kept out of the index and the sitemap: it is a tool, every design is a new
 * URL, and the listing page is the one that should rank. Every plan's page
 * renders on request, because the design rides in the query string.
 */
export async function generateMetadata(props: PageProps<"/listings/[slug]/design">): Promise<Metadata> {
  const { slug } = await props.params;
  const listing = getListing(slug);
  return {
    title: listing ? `Design the ${listing.name}` : "Home designer",
    robots: { index: false, follow: true },
  };
}

export default async function DesignPage(props: PageProps<"/listings/[slug]/design">) {
  const { slug } = await props.params;
  /* Switched off: send an old design link to the plan it was for. */
  if (!pages.homeDesigner) redirect(getListing(slug) ? `/listings/${slug}` : "/listings");
  const listing = getListing(slug);
  if (!listing) notFound();
  const spec = planSpec(listing);
  if (!spec) notFound();

  const sp = await props.searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") q.set(k, v);
    else if (Array.isArray(v) && v[0]) q.set(k, v[0]);
  }
  const homeName = [listing.name, listing.model && listing.model !== listing.name ? listing.model : undefined]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/listings" className="hover:text-ink">
            Homes
          </Link>
          <span aria-hidden> / </span>
          <Link href={`/listings/${listing.slug}`} className="hover:text-ink">
            {listing.name}
          </Link>
          <span aria-hidden> / </span>
          <span className="text-ink">Design</span>
        </nav>
        <Eyebrow className="mt-8">Home designer · {listing.builder}</Eyebrow>
        <h1 className="mt-5 font-display text-headline text-balance text-ink">Design the {listing.name}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted text-pretty">
          {`${listing.dimensions} · ${listing.beds} bed · ${listing.baths} bath. Pick from Pine Grove’s own exterior and kitchen selections and see them in Pine Grove’s visualizer, or on this plan. Standard and optional are marked apart; we confirm what each option adds.`}
        </p>
        <div className="mt-10">
          <DesignStudio spec={spec} homeName={homeName} initialQuery={q.toString()} photos={scenesFor(listing.slug)} />
        </div>
      </Container>
    </section>
  );
}
