/**
 * A kitchen, as a set of option ids, and how it travels in a URL — the same
 * contract as `choices.ts` for the exterior. Every id is checked against
 * `kitchen.ts` on the way in. Keys start with `k` so the two designs share
 * one link without colliding.
 */

import {
  APPLIANCES,
  BACKSPLASH_STANDARD,
  CABINETS,
  COUNTERTOPS,
  FLOORS,
  GROUT,
  HARDWARE,
  TILES,
  WALLS,
  findIn,
  type ApplianceFinish,
} from "./kitchen";
import type { SummaryRow } from "./choices";

export type KitchenChoices = {
  cabinet: string;
  hardware: string;
  countertop: string;
  /** `splash-4` (standard) or a tile id. */
  backsplash: string;
  /** Only meaningful with tile. */
  grout: string;
  floor: string;
  wall: string;
  appliances: ApplianceFinish["id"];
};

/* The first standard selection Pine Grove lists in each category. */
export const DEFAULT_KITCHEN: KitchenChoices = {
  cabinet: "oak-natural-flat",
  hardware: "zachary-pewter",
  countertop: "autumn-carnival",
  backsplash: BACKSPLASH_STANDARD.id,
  grout: "bright-white",
  floor: "vinyl-9626",
  wall: "vinyl-urban-stripe-vanilla",
  appliances: "white",
};

const KEYS: Record<keyof KitchenChoices, string> = {
  cabinet: "kc",
  hardware: "kh",
  countertop: "kt",
  backsplash: "kb",
  grout: "kg",
  floor: "kf",
  wall: "kw",
  appliances: "ka",
};

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function get(params: Params, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

export function readKitchen(params: Params): KitchenChoices {
  const d = DEFAULT_KITCHEN;
  const v = (k: keyof KitchenChoices) => get(params, KEYS[k]) ?? "";
  const backsplash = v("backsplash");
  const appliances = v("appliances");
  return {
    cabinet: findIn(CABINETS, v("cabinet")) ? v("cabinet") : d.cabinet,
    hardware: findIn(HARDWARE, v("hardware")) ? v("hardware") : d.hardware,
    countertop: findIn(COUNTERTOPS, v("countertop")) ? v("countertop") : d.countertop,
    backsplash: findIn(TILES, backsplash) ? backsplash : d.backsplash,
    grout: GROUT.some((g) => g.id === v("grout")) ? v("grout") : d.grout,
    floor: findIn(FLOORS, v("floor")) ? v("floor") : d.floor,
    wall: findIn(WALLS, v("wall")) ? v("wall") : d.wall,
    appliances: APPLIANCES.some((a) => a.id === appliances) ? (appliances as ApplianceFinish["id"]) : d.appliances,
  };
}

/** Writes only what differs from the standard kitchen, into `q`. */
export function writeKitchen(c: KitchenChoices, q: URLSearchParams = new URLSearchParams()) {
  (Object.keys(KEYS) as (keyof KitchenChoices)[]).forEach((k) => {
    if (k === "grout" && c.backsplash === BACKSPLASH_STANDARD.id) return;
    if (c[k] !== DEFAULT_KITCHEN[k]) q.set(KEYS[k], c[k]);
  });
  return q;
}

export function describeKitchen(c: KitchenChoices): SummaryRow[] {
  const cabinet = findIn(CABINETS, c.cabinet)!;
  const hardware = findIn(HARDWARE, c.hardware)!;
  const top = findIn(COUNTERTOPS, c.countertop)!;
  const tile = findIn(TILES, c.backsplash);
  const floor = findIn(FLOORS, c.floor)!;
  const wall = findIn(WALLS, c.wall)!;
  const appliances = APPLIANCES.find((a) => a.id === c.appliances)!;
  const rows: SummaryRow[] = [
    { label: "Cabinets", value: cabinet.label, optional: cabinet.tier === "optional" },
    { label: "Hardware", value: hardware.label, optional: hardware.tier === "optional" },
    { label: "Countertop", value: `${top.label} — ${top.group}`, optional: top.tier === "optional" },
    {
      label: "Backsplash",
      value: tile ? tile.label : BACKSPLASH_STANDARD.label,
      optional: !!tile,
    },
  ];
  if (tile) {
    rows.push({ label: "Grout", value: GROUT.find((g) => g.id === c.grout)!.label, optional: true });
  }
  rows.push(
    { label: "Kitchen floor", value: `${floor.label} — ${floor.group}`, optional: floor.tier === "optional" },
    { label: "Kitchen walls", value: `${wall.label} — ${wall.group}`, optional: wall.tier === "optional" },
    {
      label: "Appliances",
      value: `${appliances.label}${appliances.tier === "standard" ? " (standard)" : " — optional package"}`,
      optional: appliances.tier === "optional",
    },
  );
  return rows;
}
