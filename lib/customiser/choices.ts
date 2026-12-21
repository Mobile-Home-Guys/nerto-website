/**
 * A design, as a set of option ids, and how it travels in a URL.
 *
 * Shared by the page (to draw it), the browser (to change it) and the server
 * action (to describe it in the lead). Every id is checked against the option
 * lists and against the plan's own rules on the way in, so a hand-edited link
 * can never draw — or send to the CRM — a combination Pine Grove does not
 * offer on that plan.
 */

import {
  BOARD_AND_BATTEN,
  DOOR_COLOURS,
  DOOR_STYLES,
  LINEALS,
  SHAKES,
  SHINGLES,
  SHUTTERS,
  SIDING,
  TRIM,
  allSwatches,
  findDoor,
  findSwatch,
  groupOf,
  type DoorStyle,
  type GableAccent,
  type SwatchGroup,
} from "./exterior";
import { ftIn } from "./units";
import type { Pitch, PlanSpec } from "./plan";

export type ExteriorChoices = {
  pitch: Pitch;
  /** Inches. */
  sidewall: number;
  roof: string;
  siding: string;
  accent: GableAccent;
  /** Swatch id within the accent's own list; ignored when accent is none. */
  accentColour: string;
  trim: string;
  shutters: string;
  /** "none" is the standard: no lineals. */
  lineals: string;
  door: DoorStyle;
  doorColour: string;
};

export function defaultExterior(spec: PlanSpec): ExteriorChoices {
  return {
    pitch: spec.standardPitch,
    sidewall: spec.standardSidewall,
    roof: "roof-3tab",
    /* Clay is the colour Pine Grove's own visualizer opens on. */
    siding: "std-clay",
    accent: "none",
    accentColour: "shk-mist",
    trim: "trim-white",
    shutters: "sht-black",
    lineals: "none",
    door: "6-panel",
    doorColour: "door-white",
  };
}

/** URL keys, short because the whole design rides in a shareable link. */
const KEYS: Record<keyof ExteriorChoices, string> = {
  pitch: "p",
  sidewall: "wall",
  roof: "roof",
  siding: "sd",
  accent: "ac",
  accentColour: "acc",
  trim: "tr",
  shutters: "sh",
  lineals: "ln",
  door: "dr",
  doorColour: "dc",
};

const has = (groups: SwatchGroup[], id: string) => allSwatches(groups).some((s) => s.id === id);

export function accentGroup(accent: GableAccent): SwatchGroup | undefined {
  return accent === "shakes" ? SHAKES : accent === "board-and-batten" ? BOARD_AND_BATTEN : undefined;
}

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function get(params: Params, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

/** Read a design from a URL, falling back to the standard home field by field. */
export function readExterior(spec: PlanSpec, params: Params): ExteriorChoices {
  const d = defaultExterior(spec);
  const v = (k: keyof ExteriorChoices) => get(params, KEYS[k]);

  const pitch = Number(v("pitch"));
  const pitches = [spec.standardPitch, ...spec.optionalPitches];
  const sidewall = Number(v("sidewall"));
  const sidewalls = [spec.standardSidewall, ...spec.optionalSidewalls];
  const accent = v("accent");
  const okAccent: GableAccent =
    accent === "shakes" || accent === "board-and-batten" ? accent : "none";
  const ag = accentGroup(okAccent);
  const accentColour = v("accentColour") ?? "";

  const pick = (k: keyof ExteriorChoices, groups: SwatchGroup[]) => {
    const x = v(k);
    return x && has(groups, x) ? x : (d[k] as string);
  };

  return {
    pitch: pitches.includes(pitch as Pitch) ? (pitch as Pitch) : d.pitch,
    sidewall: sidewalls.includes(sidewall) ? sidewall : d.sidewall,
    roof: pick("roof", SHINGLES),
    siding: pick("siding", SIDING),
    accent: okAccent,
    accentColour: ag && has([ag], accentColour) ? accentColour : ag ? ag.options[0].id : d.accentColour,
    trim: pick("trim", [TRIM]),
    shutters: pick("shutters", [SHUTTERS]),
    lineals: v("lineals") && has([LINEALS], v("lineals")!) ? v("lineals")! : "none",
    door: findDoor(v("door") ?? "") ? (v("door") as DoorStyle) : d.door,
    doorColour: pick("doorColour", DOOR_COLOURS),
  };
}

/** The query string for a design — only what differs from the standard home. */
export function writeExterior(spec: PlanSpec, c: ExteriorChoices): URLSearchParams {
  const d = defaultExterior(spec);
  const q = new URLSearchParams();
  (Object.keys(KEYS) as (keyof ExteriorChoices)[]).forEach((k) => {
    if (k === "accentColour" && c.accent === "none") return;
    if (String(c[k]) !== String(d[k]) || (k === "accentColour" && c.accent !== "none")) {
      q.set(KEYS[k], String(c[k]));
    }
  });
  return q;
}

export type SummaryRow = { label: string; value: string; optional: boolean };

/** The design in words: what a salesperson reads, and what the page lists. */
export function describeExterior(spec: PlanSpec, c: ExteriorChoices): SummaryRow[] {
  const sidingGroup = groupOf(SIDING, c.siding)!;
  const roofGroup = groupOf(SHINGLES, c.roof)!;
  const doorColourGroup = groupOf(DOOR_COLOURS, c.doorColour)!;
  const door = findDoor(c.door)!;
  const ag = accentGroup(c.accent);
  const rows: SummaryRow[] = [
    {
      label: "Roof pitch",
      value: `${c.pitch}/12${c.pitch === spec.standardPitch ? " (standard)" : ""}`,
      optional: c.pitch !== spec.standardPitch,
    },
    {
      label: "Sidewalls",
      value: `${ftIn(c.sidewall)}${c.sidewall === spec.standardSidewall ? " (standard)" : ""}`,
      optional: c.sidewall !== spec.standardSidewall,
    },
    {
      label: "Shingles",
      value: `${findSwatch(SHINGLES, c.roof)!.label} — ${roofGroup.label}`,
      optional: roofGroup.tier === "optional",
    },
    {
      label: "Siding",
      value: `${findSwatch(SIDING, c.siding)!.label} — ${sidingGroup.label}`,
      optional: sidingGroup.tier === "optional",
    },
    {
      label: "Gable accent",
      value: ag ? `${ag.label}, ${findSwatch([ag], c.accentColour)!.label}` : "None",
      optional: !!ag,
    },
    { label: "Trim", value: findSwatch([TRIM], c.trim)!.label, optional: false },
    { label: "Shutters", value: findSwatch([SHUTTERS], c.shutters)!.label, optional: false },
    {
      label: "Lineals",
      value: c.lineals === "none" ? "None (standard)" : findSwatch([LINEALS], c.lineals)!.label,
      optional: c.lineals !== "none",
    },
    {
      label: "Front door",
      value: `${door.label} — ${door.group}`,
      optional: door.tier === "optional",
    },
    {
      label: "Door colour",
      value: findSwatch(DOOR_COLOURS, c.doorColour)!.label,
      optional: doorColourGroup.tier === "optional",
    },
  ];
  return rows;
}

export { DOOR_STYLES };
