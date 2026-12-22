import { getListing } from "@/lib/homes";
import { photoScenes, type PhotoScene } from "./photo-regions.generated";

export type { PhotoScene };

/** A photograph of Pine Grove's, with the regions the designer recolours. */
export type ScenePhoto = PhotoScene & {
  /** Set when the photograph is of another plan: that plan's name. */
  borrowedFrom?: string;
};

/**
 * The photographs a plan's designer shows.
 *
 * The exterior is this plan's own photograph or nothing: another house's
 * front would show the wrong windows, the wrong length and the wrong roof.
 * A kitchen is cabinets, a wall and the light on them, and Pine Grove
 * photographs few of them, so a plan without its own borrows one — and the
 * page says whose it is.
 */
export function scenesFor(slug: string): {
  exterior?: ScenePhoto;
  kitchen?: ScenePhoto;
} {
  const exterior = photoScenes[`${slug}-exterior`];
  let kitchen: ScenePhoto | undefined = photoScenes[`${slug}-kitchen`];
  if (!kitchen) {
    const other = Object.keys(photoScenes).find((k) => k.endsWith("-kitchen"));
    if (other) {
      const from = other.slice(0, -"-kitchen".length);
      kitchen = {
        ...photoScenes[other],
        borrowedFrom: getListing(from)?.name ?? from,
      };
    }
  }
  return { exterior, kitchen };
}
