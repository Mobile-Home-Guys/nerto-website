<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# NERTO Homes — where things live

This is the NERTO Homes site (New England Rent To Own, LLC, Chelsea, Maine). Almost every change is a data
change; routes derive from the data and should rarely be edited directly.

```
lib/homes.ts        The catalogue's types, and `lotState` — the ONE
                    hand-maintained part: which plans are standing on
                    River Road, what is featured, what is sold. The plans
                    themselves are generated (below) and `listings` is the
                    two composed. `tours` alongside it is the Matterport
                    walkthroughs, keyed by slug — kept apart from `lotState`
                    because a tour is of a plan, not a claim that the house is
                    standing in the yard. Also the size buckets, including `Mods`,
                    which keys off `construction` rather than width.
lib/catalogue.generated.ts
                    GENERATED — 412 plans from the three manufacturers NERTO
                    retails (Pine Grove, Pleasant Valley, and Champion's
                    Atlantic Homes), every one carrying the `sourceUrl` it
                    was read from. No prices; none of them publishes any.
                    Rewritten by `node scripts/import-manufacturers.mjs
                    homes`; never hand-edit it, edit `lotState` instead.
lib/inventory.ts    The platform's inventory feed. With `LISTINGS_FEED_URL`
                    set, `scripts/sync-listings.mjs` runs before every build
                    and writes `lib/inventory.generated.ts`, and that feed
                    REPLACES `lotState`: status, on-lot, featured, price,
                    photos, and homes the catalogue does not have. Unset, the
                    generated file is `null` and nothing changes. The
                    contract, and `/api/listings` which the platform reads
                    back, are in `PLATFORM.md`.
lib/projects.ts     Past projects — houses NERTO has actually delivered.
                    Evidence, as against the catalogue's plans. Ships
                    EMPTY and `/projects` is switched off to match.
lib/videos.ts       Informational videos — the process, construction loan
                    versus end loan, site work. Ships EMPTY and `/videos`
                    is switched off to match.
lib/floor-plans.ts  Room geometry in feet. Rooms must tile the footprint.
lib/communities.ts  Communities, tenure, lot rents, amenities. Currently
                    EMPTY, and `/communities` is switched off to match.
lib/photos.ts       Page heroes and one-offs, by key, plus the generated
                    `lib/photos.generated.ts` for imported homes. Absent
                    key = an empty plate; the site shows photographs only.
                    A floor-plan DRAWING is not a photograph and lives in
                    `planImage` on the listing, labelled as a drawing.
lib/pine-grove.ts   Everything Pine Grove publishes per model: a letter per
                    photograph saying which room it is, its 3D tours, its
                    floor-plan PDFs. Feeds `model-galleries.ts` and `homes.ts`.
lib/model-galleries.ts
                    Photographs the importer cannot find — shoots on Pine
                    Grove's own model pages, and NERTO's G-3160 — filed by
                    hand, several per room. Actions → Grab Pine Grove photos collects
                    new ones on `automation/pine-grove-photos` to look at first.
lib/site.ts         Business name, phone, address, canonical URL.
lib/page-config.ts  Which bands the landing page renders, in what order,
                    and which routes exist at all. Turning a page off
                    redirects it to `/` and removes its links everywhere.
                    Also the two pieces of phone chrome: `callBar`, the
                    strip above the header, and `floatingCall`.
lib/navigation.ts   Header, drawer and footer links, filtered through
                    page-config. Add a route here, not as a stray anchor.
lib/faq.ts          The questions. `/faq` shows all of them, the foot of
                    `/why-manufactured` shows the first six.
lib/promotions.ts   Live offers, each with an end date. Ships empty.
lib/blog.ts         Posts. Ships empty; `/blog` is switched off to match.
lib/custom-pages.ts Campaign pages at `/p/<slug>` — the landing page
                    narrowed to one series. Ships empty.
lib/legal.ts        Privacy and terms clauses. A draft to be reviewed by
                    a lawyer, not legal advice.
lib/company.ts      What the business claims about itself — founding year,
                    staff, principles, warranty, deposit terms. Every field
                    optional; an absent one hides its section rather than
                    being guessed at.
lib/market.ts       Facts true of this market only — counties, wind and
                    thermal zone, state titling, USDA notes. Also optional;
                    the copy falls back to a portable sentence.
lib/land/           Everything behind /land-deals: `areas.ts` prices each
                    county in the delivery radius, `geo.ts` holds the lot's
                    coordinates and the projection, and the generated file
                    holds the county boundaries. Market data in the sense
                    above — true of one radius and of no other. `geo.ts`
                    points at the yard in Chelsea and the boundaries are
                    Maine and its neighbours, but `areas.ts` prices nothing,
                    so `/land-deals` is switched off until it does.
lib/chat.ts         Every word the chat widget says, in order — the
                    greeting, the five questions, the buttons on the first
                    one, the sign-off. `components/chat-widget.tsx` reads
                    them and holds no copy of its own. The widget is a
                    guided intake, not an AI, and says so in its first
                    message; `chatWidget` in page-config switches it off.
lib/ghl/            The CRM. `fields.ts` is every contact custom field the
                    site fills in — the ONE list, read at request time by
                    `client.ts` and by `scripts/ghl-setup.mjs`, which
                    creates them in a sub-account. `custom-values.ts` is the
                    location-level values, drawn from `lib/site.ts`.
                    `map.ts` decides which answer lands in which field;
                    `submit.ts` is the single door every lead leaves by —
                    GoHighLevel, then `LEAD_WEBHOOK_URL`, then the log.
                    Adding a field is one entry in `fields.ts`, one line in
                    `map.ts`, and the next deploy — `postbuild` creates
                    whatever the CRM is missing and never fails a build.
                    `chat-embed.ts` reads the `CHAT_WIDGET` variable: set it
                    to GHL's embed snippet and GHL's own chat widget loads
                    in place of this site's — one bubble, never two.
lib/customizer/     The home designer at /listings/<slug>/customize, ported
                    from the Westgate and Tulsa sites — see "Home designer"
                    below.
lib/customiser/     The home designer at `/listings/<slug>/design` — Pine
                    Grove plans only. `exterior.ts` and `kitchen.ts` are
                    Pine Grove's own options, every colour measured from
                    the product photo at its `source`; `plan.ts` holds the
                    pitch and sidewall rules; `choices.ts` and
                    `kitchen-choices.ts` validate a design in and out of
                    the URL, for the page and for the lead alike.
                    `openings.generated.ts` is GENERATED by
                    `scripts/extract-openings.py` from the floor-plan
                    drawings, and holds only the plans that passed every
                    check; never hand-edit it. The designer repaints
                    Pine Grove's own photographs where a plan has one
                    traced: `scripts/photo-regions/<slug>-<scene>.json`
                    outlines siding, shutters, door, roof, or cabinets and
                    walls, by hand, and `scripts/build-photo-regions.py`
                    turns them into `public/photos/design/` and the
                    GENERATED `photo-regions.generated.ts`. Adding a
                    photograph is one JSON file and one run of the script.
                    The default view in both tabs is Pine Grove's own
                    Interactive Visualizer (rendered for them by Cummins
                    Configurator): one sample house and one sample kitchen,
                    stacked from transparent layers exactly as Pine Grove
                    stacks them. `scripts/import-visualizer.py` copies every
                    layer and swatch into `public/photos/visualizer/` and
                    writes the GENERATED `visualizer.generated.ts`;
                    `visualizer.ts` reads it in and out of the URL (`ve.`,
                    `vk.`, and `ev`/`kv` for which view a design means).
                    `homeDesigner` in page-config switches the whole thing
                    off.
lib/attribution.ts  First-touch UTM parameters and referrer, kept in
                    sessionStorage and posted with every lead, because GHL's
                    own attribution only sees GHL's own forms.
lib/skin.ts         Skins: the whole palette, the brand gradient, the
                    typeface pairing, the corner radii and the primary
                    button, as data. Two ship — `hearthline` (warm and
                    editorial, a serif on limestone) and `nerto` (white
                    ground, slate type, a blue-to-orange gradient on every
                    primary button, system sans — the look a Mobile Home
                    Manager deployment wears, taken from a live one rather
                    than guessed at). `activeSkin` picks one; that one line
                    restyles the site.
app/globals.css     Token structure and the fallback values. A skin
                    overrides whatever it names; edit here to restyle one
                    deployment without adding a skin.
components/landing.tsx
                    The landing page, as an ordered list of switchable
                    bands. `/` and every `/p/<slug>` render it — edit the
                    band here and both follow. It ships in the short,
                    conversion-shaped order: hero, offer, one wide
                    photograph, reviews, three steps, the catalogue, the
                    closing call and form, the hours. Eight more bands are
                    written, styled and switched off — among them the whole
                    editorial argument for a manufactured home (`ticker`,
                    `numbers`, `myth`, `cutaway`) — each one `true` away.
```

The catalogue is at `/listings`; `/homes` permanently redirects there.

Homes are browsed by size first — tiny, single, double, triple, mods. The
bucket comes from `sections` where the home has one, never from square
footage alone, because "single wide" is a claim about width and filing a
1,000 sq ft double-section home under it would be false. `Mods` is checked
before any width rule and keys off `construction: "modular"`: a modular is a
build standard, not a width, and Pleasant Valley's plans belong there
whatever their footprint. Buckets with no homes in them are not rendered, so
the site currently shows four — there are no triple-section plans.

Two statuses matter. `to-order` — "Available to order" — is the catalogue's
default and true of almost everything: a plan NERTO can build for you.
`onLot` is the five homes standing on River Road, open to walk through, and
it is the strongest thing a card can say. Both are set in `lotState`.

Re-importing the catalogue is three commands, in this order:

    node scripts/import-manufacturers.mjs photos     # images
    node scripts/import-manufacturers.mjs homes      # lib/catalogue.generated.ts
    node scripts/import-manufacturers.mjs manifest   # lib/photos.generated.ts

They need the manufacturers' own sites, so they cannot run in a sandbox
without that access. `.github/workflows/import-floor-plans.yml` runs the three
of them on a GitHub runner instead — Actions → Import floor plans → Run
workflow — and commits what they write: on a working branch to that branch, on
the default branch as a pull request. Two inputs: `refresh` re-fetches the
Pleasant Valley drawings already on disk, and `sample_unmatched` pushes the
images from pages whose plan the importer could not name to
`automation/plan-candidates`, to be looked at before any rule is widened.

Before editing `lotState`, check whether the deployment has
`LISTINGS_FEED_URL` set. If it does, the platform owns lot state, an edit to
`lotState` changes nothing on the live site, and the change belongs in the
platform. Keep `lib/inventory.generated.ts` committed as `null`.

`npm run lint` runs `scripts/check-data.mjs`, which fails if `lotState`, a
project or a custom page points at a plan that no longer exists — a model
code changing upstream is loud rather than silent.

Detailed conventions and recipes are in `.claude/skills/` — `homes`,
`photos`, `brand`, `voice`, `land-deals` and `crm`. Read the matching one before
editing; it is the contract for these files. `EDITING.md` is the same ground
for the human asking.

Never invent a fact about the business. If a dealership does not publish
its founding year, its staff or its warranty terms, delete the field in
`lib/company.ts` — the page shortens itself. `npm run check:placeholders`
(part of `npm run lint`) lists the template's fictional values still in
place, and fails outright once `NEXT_PUBLIC_SITE_URL` is a real domain.

Roughly 5,000 words of editorial copy in `components/landing.tsx`,
`lib/faq.ts` and on `/why-manufactured`, `/start-here`, `/land-deals` and
`/financing` are the template's own writing, and every deployment ships them identically. That is fine for one site and a problem
for the second one sold into the same market. `npm run check:boilerplate`
scores how much is still verbatim; the `voice` skill does the rewrite, which
keeps a locked list of facts intact.

Run `npm run lint` and `npm run build` before reporting a change done.

## Home designer

`/listings/<slug>/customize` is the home designer, ported from the Westgate
and Tulsa Home Center sites: the buyer recolours the home's own photographs,
answers three quick questions and sends the build to GoHighLevel as a scored
lead through `lib/ghl/submit.ts` (form `home-customizer`; "Save my build" is
`customizer-save`). The build lands in the "Customizer Build" field and the
contact note, with tier, home and answer tags.

What an Atlantic home offers comes from Atlantic's Décor Guide (Feb 2025,
from NERTO), entered in `lib/customizer/factory.ts` and applied to every
Atlantic plan by `builder`. Swatches are cropped from the guide into
`public/customizer/swatches/atlantic/`. The guide prints no prices.

Adding a home: write `scripts/customizer/<slug>.json` (segmentation prompts
per surface: boxes, points on and off, `minus` for what stands in front,
`exclude` polygons; `include` + `"refine": false` for a surface traced by
hand), run `python3 scripts/segment-customizer.py <slug> --debug`
(EfficientSAM, fetched into `.cache/`; check `.segment-debug/`), then
`python3 scripts/build-customizer.py`. A home appears in the designer, and
gets its "Design your …" buttons, once it has a spec.
