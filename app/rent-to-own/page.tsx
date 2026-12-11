import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { ButtonLink, buttonStyles, Container, Icon, Section, SectionHeading } from "@/components/ui";
import { pages } from "@/lib/page-config";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
import { site } from "@/lib/site";

/*
 * "Rent to own homes in Maine" is one of the most-searched phrases that
 * reaches this site, because it is half of the company's legal name. The
 * honest answer is that NERTO rents to own buildings, not homes — and that
 * answer, with the real routes to owning a home, is worth more to that
 * searcher than the home page they were landing on. Every claim here is the
 * one `lib/faq.ts` and `/financing` already make; change them there first.
 */
export const metadata: Metadata = {
  title: "Rent to Own in Maine: Sheds, Barns, Camps and Homes",
  description: `${site.name} rents to own sheds, wood sheds, horse runs and mini-camps across New England. Homes are bought, not rented to own — here are the real ways to own one in Maine, from 3.5% down.`,
  alternates: { canonical: "/rent-to-own" },
};

const HOME_ROUTES = [
  {
    title: "FHA, from 3.5% down",
    body: "On land you own, with the home on a permanent foundation. The most forgiving credit profile of any mortgage on a manufactured home.",
  },
  {
    title: "VA, 0% down",
    body: "For eligible service members and veterans, on owned land and a permanent foundation. No down payment and no mortgage insurance.",
  },
  {
    title: "Conventional, from 5% down",
    body: "Fannie Mae's MH Advantage and Freddie Mac's CHOICEHome price qualifying manufactured homes at or near site-built rates. A modular home is financed as an ordinary house from the start.",
  },
  {
    title: "MaineHousing for first-time buyers",
    body: "MaineHousing's first-home programs can be used on a manufactured home. Ask us whether you qualify.",
  },
];

export default function RentToOwnPage() {
  if (!pages.rentToOwn) redirect("/");
  const trail = [
    { href: "/", label: "Home" },
    { href: "/rent-to-own", label: "Rent to own" },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(breadcrumbJsonLd(trail))} />
      <PageHero
        photoKey="page/financing"
        index="01"
        eyebrow="New England Rent To Own"
        title="Rent to own in Maine"
        lede="We rent to own buildings — sheds, wood sheds, horse runs and mini-camps. Homes are a different product with different paperwork, and below are the real ways to own one."
        breadcrumb={trail}
      />

      <Section>
        <Reveal>
          <SectionHeading
            index="01"
            eyebrow="On rent to own"
            title="Sheds, wood sheds, horse runs and mini-camps"
            lede="Buildings are where NERTO started, and it is still the only rent-to-own storage company of its kind in Maine. They go out on rent to own right across New England."
            action={
              <a href={site.phoneHref} className={buttonStyles.primary}>
                Call {site.phone}
                <Icon.Arrow className="size-4" />
              </a>
            }
          />
        </Reveal>
      </Section>

      <section className="border-t border-line bg-surface">
        <Container className="py-20 sm:py-24">
          <Reveal>
            <SectionHeading
              index="02"
              eyebrow="Owning a home"
              title="Homes are bought, not rented to own"
              lede="If you searched for a rent-to-own home, what you are usually after is a way in with a small down payment or a credit history that needs work. Tell us your situation and we will tell you plainly which path is open to you."
            />
          </Reveal>
          <ul className="mt-12 grid gap-6 sm:grid-cols-2">
            {HOME_ROUTES.map((r) => (
              <li key={r.title} className="rounded-2xl border border-line bg-paper p-6">
                <h3 className="font-display text-xl tracking-tight text-ink">{r.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{r.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-12 flex flex-wrap gap-3">
            <ButtonLink href="/prequalify">Get pre-approved</ButtonLink>
            <ButtonLink href="/financing" variant="outline">
              Compare financing
            </ButtonLink>
            <ButtonLink href="/listings" variant="outline">
              Browse homes
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
