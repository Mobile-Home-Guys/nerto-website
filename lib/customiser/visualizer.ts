import { visualizer, type VisualizerScene } from "./visualizer.generated";

export { visualizer };
export type { VisualizerScene };

export type SceneName = keyof typeof visualizer;
export type VisualizerState = Record<string, string>;

/** URL prefix per scene, so the two never collide with each other or the drawing's keys. */
const PREFIX: Record<SceneName, string> = { exterior: "ve.", kitchen: "vk." };

const sets = (s: VisualizerScene) => s.groups.flatMap((g) => g.sets);

/**
 * A scene's choices from the URL: each one Pine Grove offers, or its default.
 * Anything else is dropped, so a link can never show a layer that does not
 * exist.
 */
export function readVisualizer(
  name: SceneName,
  q: URLSearchParams,
): VisualizerState {
  const scene = visualizer[name];
  const state: VisualizerState = { ...scene.defaults };
  for (const set of sets(scene)) {
    const v = q.get(PREFIX[name] + set.id);
    if (v && set.options.some((o) => o.value === v)) state[set.id] = v;
  }
  return state;
}

/** Writes only what differs from the default, onto `q`. */
export function writeVisualizer(
  name: SceneName,
  state: VisualizerState,
  q: URLSearchParams,
) {
  const scene = visualizer[name];
  for (const set of sets(scene)) {
    if (state[set.id] && state[set.id] !== scene.defaults[set.id])
      q.set(PREFIX[name] + set.id, state[set.id]);
  }
  return q;
}

/** The layers to stack, bottom first. */
export function layersFor(name: SceneName, state: VisualizerState) {
  return visualizer[name].layers.filter((l) =>
    Object.entries(l.when).every(([k, v]) => state[k] === v),
  );
}

/**
 * Which picture each tab shows. The visualizer is the default; the others are
 * this plan's own photograph (where one is traced) and the scale drawing.
 * Kept in the URL so a sent design says which set of choices it means.
 */
export type ExteriorMode = "visualizer" | "photo" | "drawing";
export type KitchenMode = "visualizer" | "plan";
export function readModes(q: URLSearchParams): {
  exterior: ExteriorMode;
  kitchen: KitchenMode;
} {
  const e = q.get("ev");
  return {
    exterior: e === "photo" || e === "drawing" ? e : "visualizer",
    kitchen: q.get("kv") === "plan" ? "plan" : "visualizer",
  };
}
export function writeModes(
  m: { exterior: ExteriorMode; kitchen: KitchenMode },
  q: URLSearchParams,
) {
  if (m.exterior !== "visualizer") q.set("ev", m.exterior);
  if (m.kitchen !== "visualizer") q.set("kv", m.kitchen);
  return q;
}

/** "Cabinet Optional Island" → "Cabinet Island", "Main Countertops - std." → "Main Countertops". */
const plainLabel = (l: string) => {
  const t = l
    .replace(/(^|\s)(std|opt)\.?(?=\s|$)|\b(standard|optional)\b/gi, " ")
    .replace(/\s+-\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return t ? t[0].toUpperCase() + t.slice(1) : l;
};

/**
 * One line per choice, in Pine Grove's own words. A choice is marked optional
 * only where Pine Grove's own list says so ("opt.", "Optional").
 */
export function describeVisualizer(name: SceneName, state: VisualizerState) {
  // Several sets can share one id (Standard, Premium and Premium IV siding are
  // three lists of one choice): one row per id, named by the list that holds it.
  const rows: { label: string; value: string; optional: boolean }[] = [];
  const seen = new Set<string>();
  for (const set of sets(visualizer[name])) {
    if (seen.has(set.id)) continue;
    const holder = sets(visualizer[name]).find(
      (s) =>
        s.id === set.id && s.options.some((o) => o.value === state[set.id]),
    );
    if (!holder) continue;
    seen.add(set.id);
    rows.push({
      label: plainLabel(holder.label),
      value: holder.options.find((o) => o.value === state[set.id])!.label,
      optional: /\bopt(\.|ional)/i.test(holder.label),
    });
  }
  return rows;
}
