import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Accordion } from "@/components/accordion";
import { ListingCard } from "@/components/listing-card";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { ButtonLink, Container, Icon, Section, SectionHeading } from "@/components/ui";
import { faq } from "@/lib/faq";
import { num } from "@/lib/format";
import { homeTypePage, homeTypePages } from "@/lib/home-types";
import { listings, sizeCategoryOf, type Listing, type SizeCategory } from "@/lib/homes";
import { pages } from "@/lib/page-config";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { site } from "@/lib/site";

/** How many full cards before the rest of the bucket drops to a plain list. */
const CARD_COUNT = 12;

function inBucket(bucket: SizeCategory): Listing[] {
  /* Standing on the lot first, then featured, then the catalogue order —
     the same priority the landing page gives them. */
  const rank = (l: Listing) => (l.onLot ? 0 : l.featured ? 1 : 2);
  return listings
    .filter((l) => sizeCategoryOf(l) === bucket && l.status !== "sold")
    .sort((a, b) => rank(a) - rank(b));
}

export function homeTypeMetadata(bucket: SizeCategory): Metadata {
  const page = homeTypePage(bucket);
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/${page.path}` },
    openGraph: { title: `${page.title} | ${site.name}`, description: page.description },
  };
}

export function HomeTypePage({ bucket }: { bucket: SizeCategory }) {
  if (!pages.listings) redirect("/");
  const page = homeTypePage(bucket);
  const homes = inBucket(bucket);
  if (homes.length === 0) redirect("/listings");

  const builders = [...new Set(homes.map((h) => h.builder).filter(Boolean))] as string[];
  const sizes = homes.map((h) => h.sqft);
  const range = `${num(Math.min(...sizes))}–${num(Math.max(...sizes))} sq ft`;
  const [cards, rest] = [homes.slice(0, CARD_COUNT), homes.slice(CARD_COUNT)];
  const others = homeTypePages.filter(
    (p) => p.bucket !== bucket && listings.some((l) => sizeCategoryOf(l) === p.bucket),
  );
  const questions = page.faqIndices.map((i) => faq[i]).filter(Boolean);
  const trail = [
    { href: "/", label: "Home" },
    { href: "/listings", label: "Homes" },
    { href: `/${page.path}`, label: page.label },
  ];

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: page.heading,
    numberOfItems: homes.length,
    itemListElement: homes.map((h, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${site.url}/listings/${h.slug}`,
      name: h.name,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(breadcrumbJsonLd(trail))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(itemList)} />

      <PageHero
        photoKey="page/homes"
        index="01"
        eyebrow={`${homes.length} plans · ${range}`}
        title={page.heading}
        lede={page.intro[0]}
        breadcrumb={trail}
      />

      <Section>
        <Reveal>
          <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="max-w-3xl space-y-5 text-lg leading-relaxed text-muted">
              {page.intro.slice(1).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {builders.length > 0 && (
                <p>
                  From {builders.join(", ").replace(/, ([^,]*)$/, " and $1")}. Prices depend on
                  options, delivery distance and site work, so we quote them — call{" "}
                  <a href={site.phoneHref} className="text-ink underline underline-offset-4">
                    {site.phone}
                  </a>{" "}
                  or visit the lot at {site.address.street}, {site.address.city}.
                </p>
              )}
            </div>
            <ButtonLink href="/contact">
              Book a walkthrough
              <Icon.Arrow className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" />
            </ButtonLink>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((l, i) => (
            <ListingCard key={l.slug} listing={l} priority={i < 3} className="h-full" />
          ))}
        </div>

        {rest.length > 0 && (
          <div className="mt-16">
            <h2 className="font-display text-2xl tracking-tight text-ink">
              Every {page.label.toLowerCase().replace(/s$/, "")} plan we carry
            </h2>
            <ul className="mt-6 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((l) => (
                <li key={l.slug}>
                  <Link
                    href={`/listings/${l.slug}`}
                    className="flex justify-between gap-4 border-b border-line py-2 text-ink transition-colors hover:text-ember"
                  >
                    <span>{l.name}</span>
                    <span className="font-mono text-sm text-muted">
                      {l.beds} bd · {l.baths} ba · {num(l.sqft)} sq ft
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      {questions.length > 0 && (
        <section className="border-t border-line bg-surface">
          <Container className="py-20 sm:py-24">
            <SectionHeading index="02" eyebrow="Before you choose" title="What buyers ask us" />
            <div className="mt-10">
              <Accordion
                items={questions.map((q) => ({
                  title: q.question,
                  body: (
                    <>
                      {q.answer.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </>
                  ),
                }))}
                defaultOpen={null}
              />
            </div>
            <p className="mt-10 text-muted">
              More in <Link href="/faq" className="text-ink underline underline-offset-4">questions</Link>,
              and the money side in{" "}
              <Link href="/financing" className="text-ink underline underline-offset-4">financing</Link>.
            </p>
          </Container>
        </section>
      )}

      {others.length > 0 && (
        <Container className="py-16">
          <p className="eyebrow">Other kinds of home</p>
          <ul className="mt-5 flex flex-wrap gap-3">
            {others.map((p) => (
              <li key={p.path}>
                <ButtonLink href={`/${p.path}`} variant="outline">
                  {p.label}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </Container>
      )}
    </>
  );
}
