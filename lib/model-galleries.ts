import type { Scene, SceneKind } from "./homes";
import { pineGrovePhotos } from "./pine-grove";

/**
 * Photographs of plans the importer does not carry, keyed by the plan's slug.
 *
 * `scripts/import-manufacturers.mjs` takes one photograph per room. Pine Grove
 * publishes far more than that, and `lib/pine-grove.ts` holds every one of
 * them, labelled by room. The scenes written out below are captioned by hand;
 * where a plan is in both, a hand-written caption wins and the rest of Pine
 * Grove's photographs follow it in.
 *
 * A slug here or there replaces the catalogue's scenes for that plan, and can
 * carry several photographs of the same room.
 *
 * Captions say only what the picture shows. Which bedroom or bath is the
 * primary one is written only where the photograph makes it plain.
 *
 * The first scene is the listing's cover. A key that matches no plan fails
 * `npm run lint`.
 */
export type GalleryScene = Scene & { photo: string };

const handFiled: Record<string, GalleryScene[]> = {
  "netr-g-3003": [
    { kind: "exterior", caption: "Front and side", photo: "/photos/homes/netr-g-3003/gallery/01.webp" },
    { kind: "exterior", caption: "Front elevation", photo: "/photos/homes/netr-g-3003/gallery/02.webp" },
    { kind: "kitchen", caption: "Dining area and kitchen", photo: "/photos/homes/netr-g-3003/gallery/03.webp" },
    { kind: "kitchen", caption: "Kitchen from the dining area", photo: "/photos/homes/netr-g-3003/gallery/04.webp" },
    { kind: "kitchen", caption: "Dining area", photo: "/photos/homes/netr-g-3003/gallery/05.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3003/gallery/06.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3003/gallery/07.webp" },
    { kind: "kitchen", caption: "Kitchen island", photo: "/photos/homes/netr-g-3003/gallery/08.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3003/gallery/09.webp" },
    { kind: "living", caption: "Laundry", photo: "/photos/homes/netr-g-3003/gallery/10.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3003/gallery/11.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3003/gallery/12.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3003/gallery/13.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3003/gallery/14.webp" },
    { kind: "bath", caption: "Bath with tub", photo: "/photos/homes/netr-g-3003/gallery/15.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/16.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/17.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/18.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/19.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/20.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/21.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3003/gallery/22.webp" },
    { kind: "bath", caption: "Bath with shower", photo: "/photos/homes/netr-g-3003/gallery/23.webp" },
    { kind: "bath", caption: "Shower", photo: "/photos/homes/netr-g-3003/gallery/24.webp" },
    { kind: "exterior", caption: "Side elevation", photo: "/photos/homes/netr-g-3003/gallery/25.webp" },
    { kind: "porch", caption: "Front porch", photo: "/photos/homes/netr-g-3003/gallery/26.webp" },
    { kind: "porch", caption: "Front porch", photo: "/photos/homes/netr-g-3003/gallery/27.webp" },
    { kind: "exterior", caption: "Side elevation", photo: "/photos/homes/netr-g-3003/gallery/28.webp" },
    { kind: "porch", caption: "Side deck", photo: "/photos/homes/netr-g-3003/gallery/29.webp" },
    { kind: "porch", caption: "Side deck", photo: "/photos/homes/netr-g-3003/gallery/30.webp" },
    { kind: "porch", caption: "Side deck", photo: "/photos/homes/netr-g-3003/gallery/31.webp" },
  ],
  "netr-g-3467": [
    { kind: "exterior", caption: "Front elevation", photo: "/photos/homes/netr-g-3467/gallery/01.webp" },
    { kind: "exterior", caption: "Front and side", photo: "/photos/homes/netr-g-3467/gallery/02.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3467/gallery/04.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3467/gallery/05.webp" },
    { kind: "living", caption: "Built-in media wall", photo: "/photos/homes/netr-g-3467/gallery/06.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3467/gallery/08.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3467/gallery/09.webp" },
    { kind: "kitchen", caption: "Kitchen island", photo: "/photos/homes/netr-g-3467/gallery/10.webp" },
    { kind: "kitchen", caption: "Kitchen and dining area", photo: "/photos/homes/netr-g-3467/gallery/11.webp" },
    { kind: "kitchen", caption: "Dining area", photo: "/photos/homes/netr-g-3467/gallery/12.webp" },
    { kind: "living", caption: "Hallway", photo: "/photos/homes/netr-g-3467/gallery/13.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3467/gallery/14.webp" },
    { kind: "bedroom", caption: "Closet", photo: "/photos/homes/netr-g-3467/gallery/15.webp" },
    { kind: "bath", caption: "Primary bath", photo: "/photos/homes/netr-g-3467/gallery/16.webp" },
    { kind: "bath", caption: "Primary bath shower", photo: "/photos/homes/netr-g-3467/gallery/18.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3467/gallery/19.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-3467/gallery/20.webp" },
    { kind: "bath", caption: "Main bath", photo: "/photos/homes/netr-g-3467/gallery/21.webp" },
  ],
  "netr-g-646": [
    { kind: "exterior", caption: "End elevation", photo: "/photos/homes/netr-g-646/gallery/01.webp" },
    { kind: "living", caption: "Living room and kitchen", photo: "/photos/homes/netr-g-646/gallery/03.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-646/gallery/04.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-646/gallery/05.webp" },
    { kind: "kitchen", caption: "Kitchen island", photo: "/photos/homes/netr-g-646/gallery/06.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-646/gallery/07.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-646/gallery/08.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-646/gallery/09.webp" },
    { kind: "bath", caption: "Bath", photo: "/photos/homes/netr-g-646/gallery/10.webp" },
  ],
  "netr-g-648": [
    { kind: "exterior", caption: "End elevation", photo: "/photos/homes/netr-g-648/gallery/01.webp" },
    { kind: "living", caption: "Living room and kitchen", photo: "/photos/homes/netr-g-648/gallery/02.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-648/gallery/03.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-648/gallery/04.webp" },
    { kind: "kitchen", caption: "Kitchen sink", photo: "/photos/homes/netr-g-648/gallery/06.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-648/gallery/07.webp" },
    { kind: "bath", caption: "Bath vanity", photo: "/photos/homes/netr-g-648/gallery/08.webp" },
    { kind: "bath", caption: "Bath with shower", photo: "/photos/homes/netr-g-648/gallery/09.webp" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/homes/netr-g-648/gallery/10.webp" },
    { kind: "bath", caption: "Bath with tub", photo: "/photos/homes/netr-g-648/gallery/11.webp" },
  ],
  /* A rendering, and the garage in it is built on site by others — Pine
     Grove's plan drawing says so. */
  "netr-g-1801": [
    { kind: "exterior", caption: "Exterior rendering, with a garage built on site by others", photo: "/photos/homes/netr-g-1801/gallery/01.webp" },
  ],
  "netr-g-3670": [
    { kind: "exterior", caption: "Exterior rendering, shown with a garage", photo: "/photos/homes/netr-g-3670/gallery/01.webp" },
  ],
  /* Two model homes of this plan, with different finishes. */
  "g-16-618": [
    { kind: "exterior", caption: "Front and side", photo: "/photos/homes/g-16-618/gallery/05.webp" },
    { kind: "exterior", caption: "End elevation", photo: "/photos/homes/g-16-618/gallery/01.webp" },
    { kind: "kitchen", caption: "Kitchen and dining area", photo: "/photos/homes/g-16-618/gallery/02.webp" },
    { kind: "living", caption: "Living room from the kitchen", photo: "/photos/homes/g-16-618/gallery/03.webp" },
    { kind: "bath", caption: "Bath with shower", photo: "/photos/homes/g-16-618/gallery/04.webp" },
    { kind: "kitchen", caption: "Kitchen and dining area, another home of this plan", photo: "/photos/homes/g-16-618/gallery/08.webp" },
    { kind: "kitchen", caption: "Kitchen, another home of this plan", photo: "/photos/homes/g-16-618/gallery/10.webp" },
    { kind: "kitchen", caption: "Dining area and hutch, another home of this plan", photo: "/photos/homes/g-16-618/gallery/09.webp" },
    { kind: "living", caption: "Living room from the kitchen, another home of this plan", photo: "/photos/homes/g-16-618/gallery/11.webp" },
    { kind: "living", caption: "Living room, another home of this plan", photo: "/photos/homes/g-16-618/gallery/12.webp" },
    { kind: "living", caption: "Living and dining areas, another home of this plan", photo: "/photos/homes/g-16-618/gallery/13.webp" },
  ],
  "netr-g-3458": [
    { kind: "exterior", caption: "Front and side", photo: "/photos/homes/netr-g-3458/gallery/02.webp" },
    { kind: "exterior", caption: "Front elevation", photo: "/photos/homes/netr-g-3458/gallery/01.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/netr-g-3458/gallery/03.webp" },
    { kind: "living", caption: "Living room built-in and front door", photo: "/photos/homes/netr-g-3458/gallery/11.webp" },
    { kind: "living", caption: "Living room built-in", photo: "/photos/homes/netr-g-3458/gallery/04.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3458/gallery/07.webp" },
    { kind: "kitchen", caption: "Kitchen island and dining nook", photo: "/photos/homes/netr-g-3458/gallery/10.webp" },
    { kind: "kitchen", caption: "Kitchen and hallway", photo: "/photos/homes/netr-g-3458/gallery/08.webp" },
    { kind: "bath", caption: "Primary bath", photo: "/photos/homes/netr-g-3458/gallery/12.webp" },
    { kind: "bath", caption: "Primary bath shower", photo: "/photos/homes/netr-g-3458/gallery/13.webp" },
    { kind: "bath", caption: "Primary bath linen cabinet", photo: "/photos/homes/netr-g-3458/gallery/14.webp" },
    { kind: "bath", caption: "Main bath", photo: "/photos/homes/netr-g-3458/gallery/09.webp" },
  ],
  "netr-g-3648": [
    { kind: "exterior", caption: "Front porch elevation", photo: "/photos/homes/netr-g-3648/gallery/01.webp" },
    { kind: "living", caption: "Gathering room", photo: "/photos/homes/netr-g-3648/gallery/04.webp" },
    { kind: "living", caption: "Gathering room", photo: "/photos/homes/netr-g-3648/gallery/03.webp" },
    { kind: "living", caption: "Gathering room bay windows", photo: "/photos/homes/netr-g-3648/gallery/02.webp" },
    { kind: "kitchen", caption: "Kitchen through the archway", photo: "/photos/homes/netr-g-3648/gallery/06.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/netr-g-3648/gallery/05.webp" },
    { kind: "kitchen", caption: "Kitchen from the dining area", photo: "/photos/homes/netr-g-3648/gallery/08.webp" },
    { kind: "bedroom", caption: "Primary bedroom", photo: "/photos/homes/netr-g-3648/gallery/09.webp" },
    { kind: "bath", caption: "Primary bath", photo: "/photos/homes/netr-g-3648/gallery/14.webp" },
    { kind: "bath", caption: "Primary bath shower", photo: "/photos/homes/netr-g-3648/gallery/13.webp" },
    { kind: "bath", caption: "Main bath", photo: "/photos/homes/netr-g-3648/gallery/12.webp" },
  ],
  "gh-141": [
    { kind: "exterior", caption: "Front elevation with porch", photo: "/photos/homes/gh-141/gallery/01.webp" },
    { kind: "living", caption: "Living room and front door", photo: "/photos/homes/gh-141/gallery/04.webp" },
    { kind: "living", caption: "Living room", photo: "/photos/homes/gh-141/gallery/02.webp" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/homes/gh-141/gallery/03.webp" },
  ],
  /* NERTO's own delivered home, from its project page. The aerials stay there. */
  "netr-g-3160": [
    { kind: "exterior", caption: "The home on its lot", photo: "/photos/projects/netr-g-3160/36.jpg" },
    { kind: "exterior", caption: "Front elevation", photo: "/photos/projects/netr-g-3160/32.jpg" },
    { kind: "exterior", caption: "Side elevation", photo: "/photos/projects/netr-g-3160/35.jpg" },
    { kind: "porch", caption: "Covered porch", photo: "/photos/projects/netr-g-3160/33.jpg" },
    { kind: "living", caption: "Living room", photo: "/photos/projects/netr-g-3160/14.jpg" },
    { kind: "living", caption: "Front entry", photo: "/photos/projects/netr-g-3160/23.jpg" },
    { kind: "living", caption: "Living room", photo: "/photos/projects/netr-g-3160/13.jpg" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/projects/netr-g-3160/18.jpg" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/projects/netr-g-3160/17.jpg" },
    { kind: "kitchen", caption: "Kitchen", photo: "/photos/projects/netr-g-3160/16.jpg" },
    { kind: "kitchen", caption: "Kitchen and living room", photo: "/photos/projects/netr-g-3160/06.jpg" },
    { kind: "kitchen", caption: "Kitchen island", photo: "/photos/projects/netr-g-3160/15.jpg" },
    { kind: "kitchen", caption: "Dining area", photo: "/photos/projects/netr-g-3160/07.jpg" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/projects/netr-g-3160/04.jpg" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/projects/netr-g-3160/03.jpg" },
    { kind: "bath", caption: "Bath vanity", photo: "/photos/projects/netr-g-3160/01.jpg" },
    { kind: "bath", caption: "Bath with shower", photo: "/photos/projects/netr-g-3160/02.jpg" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/projects/netr-g-3160/12.jpg" },
    { kind: "bedroom", caption: "Bedroom", photo: "/photos/projects/netr-g-3160/08.jpg" },
    { kind: "bath", caption: "Bath with tub", photo: "/photos/projects/netr-g-3160/09.jpg" },
    { kind: "living", caption: "Utility room", photo: "/photos/projects/netr-g-3160/05.jpg" },
    { kind: "porch", caption: "Side deck", photo: "/photos/projects/netr-g-3160/31.jpg" },
    { kind: "exterior", caption: "The lot from above", photo: "/photos/projects/netr-g-3160/19.jpg" },
  ],
};

/** What each letter in `pineGrovePhotos` stands for. */
const ROOMS: Record<string, [SceneKind, string]> = {
  e: ["exterior", "Exterior"],
  r: ["exterior", "Exterior, manufacturer\u2019s rendering"],
  p: ["porch", "Porch"],
  l: ["living", "Living area"],
  k: ["kitchen", "Kitchen"],
  d: ["kitchen", "Dining area"],
  b: ["bedroom", "Bedroom"],
  t: ["bath", "Bath"],
  u: ["living", "Utility room"],
  h: ["living", "Hall"],
  c: ["living", "Closet"],
  o: ["living", "Desk area"],
};

function fromPineGrove(slug: string): GalleryScene[] {
  const { rooms, cover = 1 } = pineGrovePhotos[slug];
  const byHand = new Map(handFiled[slug]?.map((s) => [s.photo, s]));
  const scenes = [...rooms].flatMap((letter, i): (GalleryScene & { n: number })[] => {
    const room = ROOMS[letter.toLowerCase()];
    if (!room) return [];
    const photo = `/photos/homes/${slug}/gallery/${String(i + 1).padStart(2, "0")}.webp`;
    const [kind, caption] = room;
    return [
      {
        ...(byHand.get(photo) ?? { kind, caption, photo }),
        ...(letter !== letter.toLowerCase() ? { tall: true } : {}),
        n: i + 1,
      },
    ];
  });
  scenes.sort((a, b) => Number(b.n === cover) - Number(a.n === cover));
  return scenes.map(({ n, ...scene }) => (void n, scene));
}

export const modelGalleries: Record<string, GalleryScene[]> = {
  ...handFiled,
  ...Object.fromEntries(Object.keys(pineGrovePhotos).map((slug) => [slug, fromPineGrove(slug)])),
};
