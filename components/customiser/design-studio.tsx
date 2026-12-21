"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { sendDesign } from "@/app/actions";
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
  findSwatch,
  type Tier,
} from "@/lib/customiser/exterior";
import {
  APPLIANCES,
  CABINETS,
  COUNTERTOPS,
  FLOORS,
  GROUT,
  HARDWARE,
  TILES,
  WALLS,
  BACKSPLASH_STANDARD,
  findIn,
} from "@/lib/customiser/kitchen";
import {
  describeExterior,
  readExterior,
  writeExterior,
  type ExteriorChoices,
  type SummaryRow,
} from "@/lib/customiser/choices";
import {
  describeKitchen,
  readKitchen,
  writeKitchen,
  type KitchenChoices,
} from "@/lib/customiser/kitchen-choices";
import { EMPTY_DESIGN_STATE } from "@/lib/customiser/lead";
import { ftIn } from "@/lib/customiser/units";
import type { Pitch, PlanSpec } from "@/lib/customiser/plan";
import { DoorPreview, Elevation, type View } from "./elevation";
import { KitchenScene, MaterialBoard } from "./kitchen-scene";
import { PhotoRecolour } from "./photo-recolour";
import { VisualizerOptions, VisualizerView } from "./visualizer-view";
import {
  describeVisualizer,
  readModes,
  readVisualizer,
  writeModes,
  writeVisualizer,
  type ExteriorMode,
  type KitchenMode,
  type VisualizerState,
} from "@/lib/customiser/visualizer";
import type { ScenePhoto } from "@/lib/customiser/photo";
import { LeadContext } from "../lead-context";
import { Badge, buttonStyles, cx, Icon } from "../ui";

type Pickable = { id: string; label: string; hex?: string };
type Group<P extends Pickable = Pickable> = {
  label: string;
  tier: Tier;
  note?: string;
  options: P[];
};

/**
 * The home designer: Pine Grove's exterior and kitchen options on one plan,
 * drawn as they are chosen. The whole design lives in the URL, so a link is
 * a saved design and the server action reads exactly what was drawn.
 */
export function DesignStudio({
  spec,
  homeName,
  initialQuery,
  photos,
}: {
  spec: PlanSpec;
  homeName: string;
  initialQuery: string;
  /** Pine Grove's photographs, with the regions this designer repaints. */
  photos: { exterior?: ScenePhoto; kitchen?: ScenePhoto };
}) {
  const [ext, setExt] = useState<ExteriorChoices>(() =>
    readExterior(spec, new URLSearchParams(initialQuery)),
  );
  const [kit, setKit] = useState<KitchenChoices>(() =>
    readKitchen(new URLSearchParams(initialQuery)),
  );
  const [tab, setTab] = useState<"exterior" | "kitchen">(() =>
    new URLSearchParams(initialQuery).get("tab") === "kitchen"
      ? "kitchen"
      : "exterior",
  );
  const [view, setView] = useState<View>("front");
  const [vExt, setVExt] = useState<VisualizerState>(() =>
    readVisualizer("exterior", new URLSearchParams(initialQuery)),
  );
  const [vKit, setVKit] = useState<VisualizerState>(() =>
    readVisualizer("kitchen", new URLSearchParams(initialQuery)),
  );
  const [modes, setModes] = useState(() => {
    const m = readModes(new URLSearchParams(initialQuery));
    return {
      ...m,
      exterior:
        m.exterior === "photo" && !photos.exterior ? "drawing" : m.exterior,
    };
  });
  const mode = modes.exterior;
  const setMode = (m: ExteriorMode) => setModes((x) => ({ ...x, exterior: m }));
  const setKitchenMode = (m: KitchenMode) =>
    setModes((x) => ({ ...x, kitchen: m }));

  const exteriorColours = {
    siding: findSwatch(SIDING, ext.siding)?.hex,
    shutters: findSwatch([SHUTTERS], ext.shutters)?.hex,
    door: findSwatch(DOOR_COLOURS, ext.doorColour)?.hex,
    roof: findSwatch(SHINGLES, ext.roof)?.hex,
  };
  const kitchenColours = {
    cabinets: findIn(CABINETS, kit.cabinet)?.hex,
    walls: findIn(WALLS, kit.wall)?.hex,
  };

  const query = useMemo(() => {
    const q = writeKitchen(kit, writeExterior(spec, ext));
    writeVisualizer("exterior", vExt, q);
    writeVisualizer("kitchen", vKit, q);
    writeModes(modes, q);
    if (tab === "kitchen") q.set("tab", "kitchen");
    return q.toString();
  }, [spec, ext, kit, vExt, vKit, modes, tab]);

  useEffect(() => {
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    window.history.replaceState(window.history.state, "", url);
  }, [query]);

  const e =
    <K extends keyof ExteriorChoices>(k: K) =>
    (v: ExteriorChoices[K]) =>
      setExt((c) => ({ ...c, [k]: v }));
  const k =
    <K extends keyof KitchenChoices>(key: K) =>
    (v: KitchenChoices[K]) =>
      setKit((c) => ({ ...c, [key]: v }));

  const read = spec.openings;
  const counts = useMemo(() => {
    if (!read) return undefined;
    const all = Object.values(read.elev).flat();
    const windows = all.filter((o) => o.type === "window");
    return {
      windows: windows.length,
      heights: windows.filter((w) => w.h).length,
      doors: all.length - windows.length,
    };
  }, [read]);

  return (
    <div>
      <div
        role="tablist"
        aria-label="Part of the home"
        className="flex gap-2 border-b border-line"
      >
        {(["exterior", "kitchen"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cx(
              "-mb-px border-b-2 px-4 py-3 text-sm font-medium capitalize transition-colors",
              tab === t
                ? "border-ember text-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* ---------------- Drawing ---------------- */}
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--chrome-h)+1.5rem)] lg:self-start">
          {tab === "exterior" ? (
            <ModeToggle
              label="Show the exterior as"
              value={mode}
              onChange={setMode}
              options={[
                ["visualizer", "Pine Grove visualizer"],
                ...(photos.exterior
                  ? ([["photo", "This home's photo"]] as const)
                  : []),
                ["drawing", "Scale drawing"],
              ]}
            />
          ) : (
            <ModeToggle
              label="Show the kitchen as"
              value={modes.kitchen}
              onChange={setKitchenMode}
              options={[
                ["visualizer", "Pine Grove visualizer"],
                ["plan", photos.kitchen ? "Photograph" : "Drawing"],
              ]}
            />
          )}
          {tab === "exterior" && mode === "visualizer" ? (
            <>
              <VisualizerView
                scene="exterior"
                state={vExt}
                alt="Pine Grove's visualizer render of a sample home, in the options chosen"
                className="rounded-card border border-line"
              />
              <VisualizerNote />
            </>
          ) : tab === "kitchen" && modes.kitchen === "visualizer" ? (
            <>
              <VisualizerView
                scene="kitchen"
                state={vKit}
                alt="Pine Grove's visualizer render of a sample kitchen, in the options chosen"
                className="rounded-card border border-line"
              />
              <VisualizerNote kitchen />
            </>
          ) : tab === "exterior" && photos.exterior && mode === "photo" ? (
            <>
              <PhotoRecolour
                scene={photos.exterior}
                colours={exteriorColours}
                alt={`Pine Grove's photograph of this home, in the colours chosen`}
                className="rounded-card border border-line"
              />
              <div className="mt-5 space-y-2 text-[0.82rem] leading-relaxed text-muted">
                <p>
                  {`Pine Grove's own photograph of this home, repainted in the colours you pick: ${listOf(
                    (["siding", "shutters", "door", "roof"] as const)
                      .filter((r) => photos.exterior?.regions[r])
                      .map((r) => (r === "door" ? "front door" : r)),
                  )}. `}
                  {photos.exterior.note ? `${photos.exterior.note} ` : null}
                  Each colour is measured from Pine Grove&rsquo;s product
                  photograph and balanced against the white trim in this one, so
                  it sits in the same daylight; the shadows and texture are the
                  photograph&rsquo;s own.
                </p>
                <p>
                  A photograph can change colour, not shape. The roof pitch, the
                  door style, gable accents and trim are shown on the scale
                  drawing, as are the porch and steps, which are not part of the
                  home. A screen is not a sample: ask to see the siding before
                  you choose.
                </p>
              </div>
            </>
          ) : tab === "exterior" ? (
            <>
              <div className="rounded-card border border-line bg-paper p-3 sm:p-5">
                <Elevation
                  spec={spec}
                  choices={ext}
                  view={view}
                  className="h-auto w-full"
                />
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {(["front", "rear", "left", "right"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    className={cx(
                      "rounded-xl border bg-paper p-1.5 text-left transition-colors",
                      view === v
                        ? "border-ink"
                        : "border-line hover:border-line-strong",
                    )}
                  >
                    <Elevation
                      spec={spec}
                      choices={ext}
                      view={v}
                      showDimensions={false}
                      className="h-14 w-full sm:h-20"
                    />
                    <span className="mt-1 block text-center text-xs capitalize text-muted">
                      {v}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-5 space-y-2 text-[0.82rem] leading-relaxed text-muted">
                <p>
                  Drawn to scale from Pine Grove&rsquo;s published figures: the{" "}
                  {ftIn((spec.openings?.width ?? spec.boxWidth) * 12)} box, the
                  sidewall height, the roof pitch, 4″ siding courses, 15″
                  shutters and a 3′0″ × 6′8″ door.
                </p>
                {counts ? (
                  <p>
                    Windows and doors are placed from Pine Grove&rsquo;s floor
                    plan for this home: {counts.windows} windows and{" "}
                    {counts.doors} {counts.doors === 1 ? "door" : "doors"} read
                    off the drawing.{" "}
                    {counts.heights === counts.windows
                      ? "Every window's height was read from its printed size."
                      : counts.heights === 0
                        ? "The printed window sizes are too small to read reliably, so every window is drawn 60″ tall — check the heights on the floor plan."
                        : `${counts.heights} window heights were read from their printed sizes; the other ${counts.windows - counts.heights} are too small to read and are drawn 60″ tall.`}{" "}
                    The floor plan on the listing is the authority.
                  </p>
                ) : (
                  <p>
                    This plan&rsquo;s drawing could not be read reliably enough
                    to place its windows and doors, so the walls are drawn
                    without them rather than guessed at. The floor plan on the
                    listing shows where they go.
                  </p>
                )}
                <p>
                  The height of the floor above the ground depends on your site;
                  it is drawn at 30″ with plain skirting. Porches and exterior
                  design packages are not drawn.
                </p>
              </div>
            </>
          ) : (
            <>
              {photos.kitchen ? (
                <PhotoRecolour
                  scene={photos.kitchen}
                  colours={kitchenColours}
                  painted={
                    findIn(CABINETS, kit.cabinet)?.finish.includes("Painted")
                      ? ["cabinets"]
                      : []
                  }
                  alt="A Pine Grove kitchen, photographed, with the cabinets and walls in the colours chosen"
                  className="rounded-card border border-line"
                />
              ) : (
                <div className="rounded-card border border-line bg-paper p-3 sm:p-5">
                  <KitchenScene choices={kit} className="h-auto w-full" />
                </div>
              )}
              <div className="mt-5">
                <MaterialBoard choices={kit} />
              </div>
              {photos.kitchen ? (
                <div className="mt-5 space-y-2 text-[0.82rem] leading-relaxed text-muted">
                  <p>
                    {photos.kitchen.borrowedFrom
                      ? `Pine Grove's photograph of the kitchen in the ${photos.kitchen.borrowedFrom} — not this home's layout, which Pine Grove has not photographed. `
                      : "Pine Grove's own photograph of this home's kitchen. "}
                    The cabinets and walls are repainted in what you pick, each
                    colour measured from Pine Grove&rsquo;s product photograph
                    and set in this room&rsquo;s light; the grain and the
                    shadows are the photograph&rsquo;s own.
                  </p>
                  <p>
                    Countertops, backsplash tile and floors are patterns, and a
                    pattern cannot be repainted honestly, so the photograph
                    keeps its own and your choices are shown on the board below
                    the photograph, in their measured colours. The appliances
                    are the ones in the photograph, whatever finish you pick.
                    Ask to see the samples.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-2 text-[0.82rem] leading-relaxed text-muted">
                  <p>
                    The materials are Pine Grove&rsquo;s, coloured from their
                    own product photographs. The layout is not this home&rsquo;s
                    kitchen — Pine Grove&rsquo;s drawings give its outline, not
                    its cabinet runs — but a generic run at standard sizes, with
                    the standard top-freezer refrigerator, gas range, 30″ hood
                    and double-bowl sink.
                  </p>
                  <p>
                    Sheet vinyl and mosaic tile patterns are not published, so
                    they are drawn in their measured colours without the
                    pattern. Ask to see the samples.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* ---------------- Options ---------------- */}
        <div className="space-y-7">
          {tab === "exterior" ? (
            mode === "visualizer" ? (
              <VisualizerOptions
                scene="exterior"
                state={vExt}
                onChange={setVExt}
              />
            ) : (
              <ExteriorOptions
                spec={spec}
                c={ext}
                e={e}
                only={
                  mode === "photo" && photos.exterior
                    ? (
                        [
                          ["siding", "siding"],
                          ["shutters", "shutters"],
                          ["roof", "roof"],
                          ["door", "doorColour"],
                        ] as const
                      )
                        .filter(([r]) => photos.exterior?.regions[r])
                        .map(([, k]) => k)
                    : undefined
                }
              />
            )
          ) : modes.kitchen === "visualizer" ? (
            <VisualizerOptions
              scene="kitchen"
              state={vKit}
              onChange={setVKit}
            />
          ) : (
            <KitchenOptions c={kit} k={k} />
          )}
        </div>
      </div>

      <div className="mt-16 grid gap-10 lg:grid-cols-2">
        <Summary
          rows={[
            ...(mode === "visualizer"
              ? describeVisualizer("exterior", vExt)
              : describeExterior(spec, ext)
            ).map((r) => ({ ...r, part: "Exterior" })),
            ...(modes.kitchen === "visualizer"
              ? describeVisualizer("kitchen", vKit)
              : describeKitchen(kit)
            ).map((r) => ({ ...r, part: "Kitchen" })),
          ]}
          query={query}
          onReset={() => {
            setExt(readExterior(spec, new URLSearchParams()));
            setKit(readKitchen(new URLSearchParams()));
            setVExt(readVisualizer("exterior", new URLSearchParams()));
            setVKit(readVisualizer("kitchen", new URLSearchParams()));
          }}
        />
        <SendDesign slug={spec.slug} homeName={homeName} query={query} />
      </div>
    </div>
  );
}

function ModeToggle<M extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: M;
  onChange: (m: M) => void;
  options: readonly (readonly [M, string])[];
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="mb-4 inline-flex max-w-full flex-wrap rounded-3xl border border-line bg-paper p-1 text-sm"
    >
      {options.map(([m, text]) => (
        <button
          key={m}
          onClick={() => onChange(m)}
          aria-pressed={value === m}
          className={cx(
            "rounded-full px-4 py-1.5 font-medium transition-colors",
            value === m ? "bg-ink text-paper" : "text-muted hover:text-ink",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function VisualizerNote({ kitchen = false }: { kitchen?: boolean }) {
  return (
    <div className="mt-5 space-y-2 text-[0.82rem] leading-relaxed text-muted">
      <p>
        {kitchen
          ? "Pine Grove's own Interactive Visualizer: renders of one sample kitchen, with every cabinet, countertop, backsplash, floor, wall and appliance option shown as Pine Grove shows it. "
          : "Pine Grove's own Interactive Visualizer: renders of one sample home, with every roof pitch, siding, accent, trim, porch, shutter and door option shown as Pine Grove shows it. "}
        The options and their names are Pine Grove&rsquo;s.{" "}
        {kitchen
          ? "The room is not this home's kitchen layout; switch views to see that."
          : "The house is not this plan; switch views to see this home's own shape."}
      </p>
      <p>
        A screen is not a sample: ask to see the real materials before you
        choose.
      </p>
    </div>
  );
}

const listOf = (xs: string[]) =>
  xs.length < 2
    ? xs.join("")
    : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

/* ------------------------------------------------------------------ *
 * Exterior options
 * ------------------------------------------------------------------ */

const PITCH_REASON: Record<Pitch, string> = {
  3: "3/12 is the multi-section pitch; single-section homes are built at 4/12.",
  4: "4/12 is the single-section pitch; multi-section homes are built at 3/12.",
  5: "Pine Grove offers 5/12 on 24′- and 28′-wide multi-section homes only.",
  7: "Pine Grove offers 7/12 on 28′-wide multi-section homes only.",
};

function ExteriorOptions({
  spec,
  c,
  e,
  only,
}: {
  spec: PlanSpec;
  c: ExteriorChoices;
  e: <K extends keyof ExteriorChoices>(k: K) => (v: ExteriorChoices[K]) => void;
  /** On a photograph, only the choices it can show: the rest would do nothing. */
  only?: (keyof ExteriorChoices)[];
}) {
  const show = (k: keyof ExteriorChoices) => !only || only.includes(k);
  const pitches = [spec.standardPitch, ...spec.optionalPitches];
  const walls = [spec.standardSidewall, ...spec.optionalSidewalls];
  const accentGroups: Group[] =
    c.accent === "shakes"
      ? [SHAKES]
      : c.accent === "board-and-batten"
        ? [BOARD_AND_BATTEN]
        : [];
  return (
    <>
      {only && (
        <p className="text-sm leading-relaxed text-muted">
          These are the parts this photograph can change. Roof pitch, sidewalls,
          gable accents, trim, lineals and the door style are on the scale
          drawing.
        </p>
      )}
      {show("pitch") && (
        <Field label="Roof pitch">
          <div className="flex flex-wrap gap-2">
            {([3, 4, 5, 7] as Pitch[]).map((p) => {
              const ok = pitches.includes(p);
              return (
                <Chip
                  key={p}
                  on={c.pitch === p}
                  disabled={!ok}
                  title={ok ? undefined : PITCH_REASON[p]}
                  onClick={() => e("pitch")(p)}
                >
                  {p}/12{p === spec.standardPitch ? " · std" : ""}
                </Chip>
              );
            })}
          </div>
          {spec.optionalPitches.length === 0 && (
            <p className="mt-2 text-xs text-muted">
              {spec.sections === "single"
                ? "Pine Grove builds single-section homes at 4/12. Steeper roofs are offered on 24′- and 28′-wide multi-sections."
                : "Steeper roofs are offered on 24′- and 28′-wide multi-sections only."}
            </p>
          )}
        </Field>
      )}

      {show("sidewall") && (
        <Field label="Sidewalls">
          <div className="flex flex-wrap gap-2">
            {[spec.standardSidewall, 96].map((w) => {
              const ok = walls.includes(w);
              return (
                <Chip
                  key={w}
                  on={c.sidewall === w}
                  disabled={!ok}
                  title={
                    ok
                      ? undefined
                      : "Pine Grove lists 7′4″ sidewalls on NETR multi-sections, with no 8′ option."
                  }
                  onClick={() => e("sidewall")(w)}
                >
                  {ftIn(w)}
                  {w === spec.standardSidewall ? " · std" : ""}
                </Chip>
              );
            })}
          </div>
        </Field>
      )}

      {show("siding") && (
        <Swatches
          label="Siding"
          groups={SIDING}
          value={c.siding}
          onChange={e("siding")}
        />
      )}

      {show("accent") && (
        <Field label="Gable accent">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["none", "None · std"],
                ["shakes", "Shakes"],
                ["board-and-batten", "Board & batten"],
              ] as const
            ).map(([id, label]) => (
              <Chip
                key={id}
                on={c.accent === id}
                onClick={() => {
                  e("accent")(id);
                  if (id === "shakes") e("accentColour")(SHAKES.options[0].id);
                  if (id === "board-and-batten")
                    e("accentColour")(BOARD_AND_BATTEN.options[0].id);
                }}
              >
                {label}
              </Chip>
            ))}
          </div>
          {accentGroups.length > 0 && (
            <div className="mt-3">
              <Swatches
                label=""
                groups={accentGroups}
                value={c.accentColour}
                onChange={e("accentColour")}
                bare
              />
            </div>
          )}
        </Field>
      )}

      {show("roof") && (
        <Swatches
          label="Shingles"
          groups={SHINGLES}
          value={c.roof}
          onChange={e("roof")}
        />
      )}
      {show("trim") && (
        <Swatches
          label="Trim"
          groups={[TRIM]}
          value={c.trim}
          onChange={e("trim")}
        />
      )}
      {show("shutters") && (
        <Swatches
          label="Shutters"
          groups={[SHUTTERS]}
          value={c.shutters}
          onChange={e("shutters")}
        />
      )}
      {show("lineals") && (
        <Swatches
          label="Lineals"
          groups={[{ ...LINEALS, options: LINEALS.options }]}
          value={c.lineals}
          onChange={e("lineals")}
          none={{
            label: "None · std",
            on: c.lineals === "none",
            pick: () => e("lineals")("none"),
          }}
        />
      )}

      {show("door") && (
        <Field
          label="Front door"
          value={
            DOOR_STYLES.flatMap((g) => g.options).find((d) => d.id === c.door)
              ?.label
          }
        >
          {DOOR_STYLES.map((g) => (
            <div key={g.label} className="mt-3 first:mt-0">
              <GroupHead label={g.label} tier={g.tier} />
              <div className="mt-2 grid grid-cols-6 gap-1.5">
                {g.options.map((d) => (
                  <button
                    key={d.id}
                    title={d.label}
                    aria-label={d.label}
                    aria-pressed={c.door === d.id}
                    onClick={() => e("door")(d.id)}
                    className={cx(
                      "rounded-lg border bg-surface p-1 transition-colors",
                      c.door === d.id
                        ? "border-ink ring-1 ring-ink"
                        : "border-line hover:border-line-strong",
                    )}
                  >
                    <DoorPreview
                      style={d.id}
                      colour={
                        DOOR_COLOURS.flatMap((x) => x.options).find(
                          (x) => x.id === c.doorColour,
                        )!.hex
                      }
                      className="h-12 w-full"
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </Field>
      )}
      {show("doorColour") && (
        <Swatches
          label="Door colour"
          groups={DOOR_COLOURS}
          value={c.doorColour}
          onChange={e("doorColour")}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Kitchen options
 * ------------------------------------------------------------------ */

function KitchenOptions({
  c,
  k,
}: {
  c: KitchenChoices;
  k: <K extends keyof KitchenChoices>(key: K) => (v: KitchenChoices[K]) => void;
}) {
  const hardware: Group[] = HARDWARE.map((g) => ({
    ...g,
    options: g.options.map((h) => ({ id: h.id, label: h.label, hex: h.pull })),
  }));
  const tile = c.backsplash !== BACKSPLASH_STANDARD.id;
  return (
    <>
      <Swatches
        label="Cabinets"
        groups={CABINETS}
        value={c.cabinet}
        onChange={k("cabinet")}
      />
      <Swatches
        label="Hardware"
        groups={hardware}
        value={c.hardware}
        onChange={k("hardware")}
      />
      <Swatches
        label="Countertop"
        groups={COUNTERTOPS}
        value={c.countertop}
        onChange={k("countertop")}
      />
      <Swatches
        label="Backsplash"
        groups={TILES}
        value={c.backsplash}
        onChange={k("backsplash")}
        none={{
          label: "4″ matching · std",
          on: !tile,
          pick: () => k("backsplash")(BACKSPLASH_STANDARD.id),
        }}
      />
      {tile && (
        <Swatches
          label="Grout"
          groups={[{ label: "For tile", tier: "optional", options: GROUT }]}
          value={c.grout}
          onChange={k("grout")}
        />
      )}
      <Swatches
        label="Kitchen floor"
        groups={FLOORS}
        value={c.floor}
        onChange={k("floor")}
      />
      <Swatches
        label="Kitchen walls"
        groups={WALLS}
        value={c.wall}
        onChange={k("wall")}
      />
      <Field
        label="Appliances"
        value={APPLIANCES.find((a) => a.id === c.appliances)!.note}
      >
        <div className="flex flex-wrap gap-2">
          {APPLIANCES.map((a) => (
            <Chip
              key={a.id}
              on={c.appliances === a.id}
              onClick={() => k("appliances")(a.id)}
            >
              {a.label}
              {a.tier === "standard" ? " · std" : ""}
            </Chip>
          ))}
        </div>
      </Field>
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Controls
 * ------------------------------------------------------------------ */

function Field({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="eyebrow">{label}</legend>
      {value && <p className="mt-1.5 text-sm text-ink">{value}</p>}
      <div className="mt-3">{children}</div>
    </fieldset>
  );
}

function GroupHead({
  label,
  tier,
  note,
}: {
  label: string;
  tier: Tier;
  note?: string;
}) {
  return (
    <div>
      <p className="flex items-center gap-2 text-xs font-medium text-ink-soft">
        {label}
        <Badge
          tone={tier === "standard" ? "moss" : "muted"}
          className="!px-2 !py-0.5 !text-[0.55rem]"
        >
          {tier}
        </Badge>
      </p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

function Chip({
  on,
  disabled,
  title,
  onClick,
  children,
}: {
  on: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cx(
        "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        on
          ? "border-ink bg-ink text-paper"
          : "border-line-strong text-ink hover:border-ink",
        disabled &&
          "cursor-not-allowed border-dashed opacity-45 hover:border-line-strong",
      )}
    >
      {children}
    </button>
  );
}

function Swatches<P extends Pickable>({
  label,
  groups,
  value,
  onChange,
  none,
  bare,
}: {
  label: string;
  groups: Group<P>[];
  value: string;
  onChange: (id: string) => void;
  none?: { label: string; on: boolean; pick: () => void };
  bare?: boolean;
}) {
  const picked = groups.flatMap((g) => g.options).find((o) => o.id === value);
  const body = (
    <div className="space-y-4">
      {none && (
        <Chip on={none.on} onClick={none.pick}>
          {none.label}
        </Chip>
      )}
      {groups.map((g) => (
        <div key={g.label}>
          {!bare && <GroupHead label={g.label} tier={g.tier} note={g.note} />}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {g.options.map((o) => (
              <button
                key={o.id}
                type="button"
                title={o.label}
                aria-label={o.label}
                aria-pressed={o.id === value}
                onClick={() => onChange(o.id)}
                className={cx(
                  "size-8 rounded-full border transition-transform hover:scale-110",
                  o.id === value
                    ? "border-ink ring-2 ring-ink ring-offset-2 ring-offset-paper"
                    : "border-line-strong",
                )}
                style={{ background: o.hex }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  if (bare) return body;
  return (
    <Field label={label} value={none?.on ? undefined : picked?.label}>
      {body}
    </Field>
  );
}

/* ------------------------------------------------------------------ *
 * Summary and send
 * ------------------------------------------------------------------ */

function Summary({
  rows,
  query,
  onReset,
}: {
  rows: (SummaryRow & { part: string })[];
  query: string;
  onReset: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const optional = rows.filter((r) => r.optional).length;
  return (
    <div>
      <h2 className="font-display text-2xl tracking-tight text-ink">
        Your selections
      </h2>
      <p className="mt-2 text-sm text-muted">
        {optional === 0
          ? "Everything here is Pine Grove's standard."
          : `${optional} optional ${optional === 1 ? "selection" : "selections"} — each adds to the price, which we confirm with Pine Grove.`}
      </p>
      <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
        {rows.map((r) => (
          <div key={r.part + r.label} className="flex gap-4 py-2.5">
            <dt className="w-32 shrink-0 text-muted">{r.label}</dt>
            <dd className="flex-1 text-ink">
              {r.value}
              {r.optional && (
                <span className="ml-2 text-xs text-ember">optional</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          className={buttonStyles.small}
          onClick={async () => {
            const url = `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ""}`;
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            } catch {
              window.prompt("Copy this link to your design:", url);
            }
          }}
        >
          {copied ? "Link copied" : "Copy a link to this design"}
        </button>
        <button type="button" className={buttonStyles.small} onClick={onReset}>
          Back to standard
        </button>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-muted">
        Colours are measured from Pine Grove&rsquo;s product photographs, and a
        screen is not a sample — see the real siding, cabinets and countertops
        before you decide. Options and availability are confirmed with Pine
        Grove for your order.
      </p>
    </div>
  );
}

function SendDesign({
  slug,
  homeName,
  query,
}: {
  slug: string;
  homeName: string;
  query: string;
}) {
  const [state, action, pending] = useActionState(
    sendDesign,
    EMPTY_DESIGN_STATE,
  );
  const errors = state.fieldErrors ?? {};
  const was = state.values ?? {};
  const field =
    "w-full rounded-xl border border-line-strong bg-paper px-4 py-3 text-[0.95rem] text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none";
  return (
    <form
      action={action}
      noValidate
      className="rounded-card border border-line bg-surface p-6 sm:p-8"
    >
      <input
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      <input type="hidden" name="home" value={slug} />
      <input type="hidden" name="design" value={query} />
      <LeadContext />
      <h2 className="font-display text-2xl tracking-tight text-ink">
        Send us this design
      </h2>
      <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">
        We&rsquo;ll go through the {homeName} as you&rsquo;ve drawn it — what
        Pine Grove can build, and what each option adds.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="eyebrow">Your name</span>
          <input
            name="name"
            autoComplete="name"
            defaultValue={was.name}
            className={cx(field, "mt-2", errors.name && "border-ember")}
          />
          {errors.name && (
            <span className="mt-1.5 block text-xs text-ember">
              {errors.name}
            </span>
          )}
        </label>
        <label className="block">
          <span className="eyebrow">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={was.email}
            className={cx(field, "mt-2", errors.email && "border-ember")}
          />
          {errors.email && (
            <span className="mt-1.5 block text-xs text-ember">
              {errors.email}
            </span>
          )}
        </label>
        <label className="block">
          <span className="eyebrow">Phone (optional)</span>
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={was.phone}
            className={cx(field, "mt-2", errors.phone && "border-ember")}
          />
          {errors.phone && (
            <span className="mt-1.5 block text-xs text-ember">
              {errors.phone}
            </span>
          )}
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow">Anything else (optional)</span>
          <textarea
            name="message"
            rows={3}
            defaultValue={was.message}
            className={cx(field, "mt-2 resize-y")}
          />
        </label>
      </div>
      {state.status === "error" &&
        !errors.name &&
        !errors.email &&
        !errors.phone && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-ember bg-surface-2 px-4 py-3 text-sm text-ink"
          >
            {state.message}
          </p>
        )}
      <button
        type="submit"
        disabled={pending}
        className={cx(buttonStyles.primary, "mt-6 w-full !py-4 text-base")}
      >
        {pending ? "Sending…" : "Send my design"}
        {!pending && (
          <Icon.Arrow className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" />
        )}
      </button>
    </form>
  );
}
