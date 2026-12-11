import type { Palette, Picks } from "./types";

/* Pure helpers, shared by the page (a client component) and the server
   action — so nothing here may import the catalogue. */

/**
 * A build as it arrives from the browser, kept to what the palette offers:
 * an unknown group or finish is dropped rather than echoed into the CRM.
 */
export function cleanPicks(palette: Palette, raw: unknown): Picks {
  const out: Picks = {};
  if (!raw || typeof raw !== "object") return out;
  const given = raw as Record<string, unknown>;
  for (const step of palette.steps) {
    for (const group of step.groups) {
      const v = given[group.id];
      if (typeof v !== "string") continue;
      if (v === "none" && group.optional) out[group.id] = v;
      else if (group.finishes.some((f) => f.id === v)) out[group.id] = v;
    }
  }
  return out;
}

/**
 * The build as a salesperson reads it: one line per pick, room by room,
 * with "not picked yet" where the buyer left it for the call.
 */
export function buildLines(palette: Palette, picks: Picks): string[] {
  const lines: string[] = [];
  for (const step of palette.steps) {
    for (const group of step.groups) {
      const id = picks[group.id];
      const f = group.finishes.find((x) => x.id === id);
      const value =
        id === "none"
          ? "None"
          : f
            ? [f.label, f.tag, f.tier === "upgrade" ? "(upgrade)" : undefined].filter(Boolean).join(" ")
            : "Not picked yet";
      lines.push(`${step.label} · ${group.label}: ${value}`);
    }
  }
  return lines;
}

export function pickCount(palette: Palette, picks: Picks): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const step of palette.steps)
    for (const group of step.groups) {
      total++;
      if (picks[group.id]) done++;
    }
  return { done, total };
}
