"use client";

import { useId, type ReactNode } from "react";
import {
  APPLIANCES,
  CABINETS,
  COUNTERTOPS,
  FLOORS,
  GROUT,
  HARDWARE,
  TILES,
  WALLS,
  findIn,
  type Cabinet,
  type Countertop,
  type Floor,
  type Hardware,
  type Material,
  type Tile,
} from "@/lib/customiser/kitchen";
import type { KitchenChoices } from "@/lib/customiser/kitchen-choices";
import { lightness, seeded, shade } from "@/lib/customiser/colour";

/**
 * A run of kitchen, drawn to scale in inches, wearing the chosen materials.
 *
 * The materials are Pine Grove's and their colours are measured (see
 * `lib/customiser/kitchen.ts`). The run itself is NOT this plan's kitchen:
 * Pine Grove's drawings give a kitchen's outline, not its cabinet elevations,
 * so the run is a generic one at the industry's standard sizes — 36″ counter
 * height, 18″ to the wall cabinets, 30″ wall cabinets — with the standard
 * Whirlpool pair (a 30″ top-freezer refrigerator and a 30″ freestanding gas
 * range under a 30″ hood) and the standard double-bowl sink. The page says so.
 */

const COUNTER = 36;
const TOP = 1.5;
const KICK = 4;
const UPPER_BOTTOM = 54;
const UPPER_TOP = 84;
const CEILING = 90; // 7′6″, Pine Grove's standard sidewall

type Run = { kind: "fridge" | "range" | "sink" | "base"; w: number };
const RUN: Run[] = [
  { kind: "fridge", w: 30 },
  { kind: "base", w: 18 },
  { kind: "sink", w: 36 },
  { kind: "base", w: 24 },
  { kind: "range", w: 30 },
  { kind: "base", w: 15 },
];
const WIDTH = RUN.reduce((a, r) => a + r.w, 0);
const PAD = 6;

export function KitchenScene({
  choices,
  className,
}: {
  choices: KitchenChoices;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const cab = findIn(CABINETS, choices.cabinet)!;
  const hw = findIn(HARDWARE, choices.hardware)!;
  const top = findIn(COUNTERTOPS, choices.countertop)!;
  const tile = findIn(TILES, choices.backsplash);
  const grout = GROUT.find((g) => g.id === choices.grout)!;
  const wall = findIn(WALLS, choices.wall)!;
  const floor = findIn(FLOORS, choices.floor)!;
  const finish = choices.appliances;

  const Y = (h: number) => CEILING - h; // height above floor → SVG y
  const xs: number[] = [];
  RUN.reduce((x, r) => (xs.push(x), x + r.w), 0);

  const splashTop = tile ? UPPER_BOTTOM : COUNTER + 4;
  const parts: ReactNode[] = [];

  /* Wall, ceiling line, floor band. */
  parts.push(
    <rect
      key="wall"
      x={0}
      y={0}
      width={WIDTH}
      height={CEILING}
      fill={wall.hex}
    />,
  );

  /* Backsplash behind the counter run (not behind the fridge). */
  const splashX = RUN[0].w;
  const splashW = WIDTH - splashX;
  if (tile) {
    parts.push(
      <TileField
        key="tile"
        x={splashX}
        y={Y(splashTop)}
        w={splashW}
        h={splashTop - COUNTER}
        tile={tile}
        grout={grout.hex}
        seed={uid + tile.id}
      />,
    );
  } else {
    parts.push(
      <Surface
        key="splash"
        x={splashX}
        y={Y(splashTop)}
        w={splashW}
        h={4}
        m={top}
        seed={uid + "s"}
      />,
    );
  }

  RUN.forEach((r, i) => {
    const x = xs[i];
    if (r.kind === "fridge") {
      parts.push(<Fridge key={`f${i}`} x={x} w={r.w} finish={finish} Y={Y} />);
      /* A 15″ wall cabinet over the refrigerator. */
      parts.push(
        <CabinetBox
          key={`fu${i}`}
          x={x}
          y={Y(UPPER_TOP)}
          w={r.w}
          h={15}
          cab={cab}
          hw={hw}
          kind="door-pair"
          seed={uid + i}
        />,
      );
      return;
    }
    if (r.kind === "range") {
      parts.push(<Range key={`r${i}`} x={x} w={r.w} finish={finish} Y={Y} />);
      /* An 18″ wall cabinet over the 30″ hood. */
      parts.push(
        <CabinetBox
          key={`ru${i}`}
          x={x}
          y={Y(UPPER_TOP)}
          w={r.w}
          h={18}
          cab={cab}
          hw={hw}
          kind="door-pair"
          seed={uid + i}
        />,
      );
      parts.push(
        <Hood
          key={`h${i}`}
          x={x}
          y={Y(UPPER_TOP - 18)}
          w={r.w}
          finish={finish}
        />,
      );
      return;
    }
    /* Base cabinet: a drawer over doors, on a toe kick. */
    parts.push(
      <rect
        key={`k${i}`}
        x={x}
        y={Y(KICK)}
        width={r.w}
        height={KICK}
        fill={shade(cab.hex, -0.55)}
      />,
      <CabinetBox
        key={`b${i}`}
        x={x}
        y={Y(COUNTER - TOP)}
        w={r.w}
        h={COUNTER - TOP - KICK}
        cab={cab}
        hw={hw}
        kind={
          r.kind === "sink" ? "sink-base" : r.w >= 24 ? "base-pair" : "base"
        }
        seed={uid + i}
      />,
    );
    /* Wall cabinets, 30″. */
    parts.push(
      <CabinetBox
        key={`u${i}`}
        x={x}
        y={Y(UPPER_TOP)}
        w={r.w}
        h={UPPER_TOP - UPPER_BOTTOM}
        cab={cab}
        hw={hw}
        kind={r.w >= 24 ? "door-pair" : "door"}
        seed={uid + "u" + i}
      />,
    );
    if (r.kind === "sink")
      parts.push(<Faucet key="faucet" x={x + r.w / 2} y={Y(COUNTER)} />);
  });

  /* Countertop edge across every base run (not over fridge or range). */
  RUN.forEach((r, i) => {
    if (r.kind === "fridge" || r.kind === "range") return;
    parts.push(
      <Surface
        key={`t${i}`}
        x={xs[i] - 0.5}
        y={Y(COUNTER)}
        w={r.w + 1}
        h={TOP}
        m={top}
        seed={uid + "t" + i}
        edge
      />,
    );
  });

  return (
    <svg
      viewBox={`${-PAD} ${-PAD} ${WIDTH + PAD * 2} ${CEILING + PAD + 5}`}
      className={className}
      role="img"
      aria-label={`Kitchen: ${cab.label} cabinets, ${top.label} countertop, ${finish} appliances`}
    >
      {parts}
      {/* Floor, seen edge-on. */}
      <FloorStrip
        x={-PAD}
        y={CEILING}
        w={WIDTH + PAD * 2}
        h={5}
        floor={floor}
        seed={uid + "fl"}
      />
      <line
        x1={-PAD}
        x2={WIDTH + PAD}
        y1={CEILING}
        y2={CEILING}
        stroke={shade(floor.hex, -0.35)}
        strokeWidth={0.4}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ *
 * Materials
 * ------------------------------------------------------------------ */

/** A countertop surface: the measured base, with its own flecks or veins. */
function Surface({
  x,
  y,
  w,
  h,
  m,
  seed,
  edge,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  m: Countertop;
  seed: string;
  edge?: boolean;
}) {
  const rnd = seeded(seed);
  const marks: ReactNode[] = [];
  if (m.figure === "speckle") {
    const n = Math.round(w * h * 0.9);
    for (let i = 0; i < n; i++) {
      const dark = rnd() < 0.55;
      marks.push(
        <circle
          key={i}
          cx={x + rnd() * w}
          cy={y + rnd() * h}
          r={0.12 + rnd() * 0.25}
          fill={dark ? m.low : m.high}
          opacity={0.85}
        />,
      );
    }
  } else if (m.figure === "vein") {
    const n = Math.max(1, Math.round(w / 14));
    for (let i = 0; i < n; i++) {
      const x0 = x + rnd() * w;
      const len = 8 + rnd() * 20;
      marks.push(
        <path
          key={i}
          d={`M${x0} ${y} q ${len * 0.3} ${h * 0.6} ${len} ${h}`}
          stroke={m.low === m.hex ? shade(m.hex, -0.12) : m.low}
          strokeWidth={0.25 + rnd() * 0.3}
          fill="none"
          opacity={0.8}
        />,
      );
    }
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={m.hex} />
      <svg
        x={x}
        y={y}
        width={w}
        height={h}
        viewBox={`${x} ${y} ${w} ${h}`}
        overflow="hidden"
      >
        {marks}
      </svg>
      {edge && (
        <line
          x1={x}
          x2={x + w}
          y1={y + h}
          y2={y + h}
          stroke={shade(m.hex, -0.3)}
          strokeWidth={0.25}
        />
      )}
    </g>
  );
}

function TileField({
  x,
  y,
  w,
  h,
  tile,
  grout,
  seed,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tile: Tile;
  grout: string;
  seed: string;
}) {
  const rnd = seeded(seed);
  const cells: ReactNode[] = [];
  if (tile.layout.kind === "running-bond") {
    const { w: tw, h: th } = tile.layout;
    const rows = Math.ceil(h / th);
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? tw / 2 : 0;
      for (let cx = -off; cx < w; cx += tw) {
        const t = rnd();
        cells.push(
          <rect
            key={`${r}-${cx}`}
            x={x + cx + 0.0625}
            y={y + h - (r + 1) * th + 0.0625}
            width={tw - 0.125}
            height={th - 0.125}
            fill={
              t < 0.33
                ? shade(tile.hex, -0.03)
                : t > 0.66
                  ? shade(tile.hex, 0.04)
                  : tile.hex
            }
          />,
        );
      }
    }
  } else {
    /* Pattern not published: the measured colour, with its tonal range as
       a fine mottle. */
    for (let i = 0; i < w * h * 0.5; i++) {
      cells.push(
        <rect
          key={i}
          x={x + rnd() * w}
          y={y + rnd() * h}
          width={0.6}
          height={0.6}
          fill={rnd() < 0.5 ? tile.low : tile.high}
          opacity={0.35}
        />,
      );
    }
  }
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={tile.layout.kind === "sheet" ? tile.hex : grout}
      />
      <svg
        x={x}
        y={y}
        width={w}
        height={h}
        viewBox={`${x} ${y} ${w} ${h}`}
        overflow="hidden"
      >
        {cells}
      </svg>
    </g>
  );
}

function FloorStrip({
  x,
  y,
  w,
  h,
  floor,
  seed,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  floor: Floor;
  seed: string;
}) {
  return (
    <svg
      x={x}
      y={y}
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      overflow="hidden"
    >
      <FloorPattern w={w} h={h} floor={floor} seed={seed} scale={0.35} />
    </svg>
  );
}

/** The floor laid flat, in plan. `scale` foreshortens its depth. */
function FloorPattern({
  w,
  h,
  floor,
  seed,
  scale = 1,
}: {
  w: number;
  h: number;
  floor: Floor;
  seed: string;
  scale?: number;
}) {
  const rnd = seeded(seed);
  const parts: ReactNode[] = [
    <rect key="base" width={w} height={h} fill={floor.hex} />,
  ];
  const L = floor.layout;
  if (L.kind === "plank" || L.kind === "tile") {
    /* Planks run across the room; tiles are laid on a half offset. */
    const rowH = L.w * scale;
    const len = L.l;
    for (let r = 0; r * rowH < h; r++) {
      const off = L.kind === "tile" ? (r % 2 ? len / 2 : 0) : rnd() * len;
      for (let x = -off; x < w; x += len) {
        const t = rnd();
        parts.push(
          <rect
            key={`${r}-${x}`}
            x={x}
            y={r * rowH}
            width={len}
            height={rowH}
            fill={
              L.kind === "plank"
                ? t < 0.33
                  ? floor.low
                  : t > 0.66
                    ? floor.high
                    : floor.hex
                : floor.hex
            }
            opacity={L.kind === "plank" ? 0.55 : 1}
            stroke={shade(floor.hex, -0.25)}
            strokeWidth={L.kind === "tile" ? 0.2 : 0.12}
          />,
        );
      }
    }
  } else {
    /* Sheet vinyl: its pattern is not published; its tonal range is. */
    for (let i = 0; i < w * h * 0.25; i++) {
      parts.push(
        <rect
          key={i}
          x={rnd() * w}
          y={rnd() * h}
          width={1.2}
          height={1.2 * scale}
          fill={rnd() < 0.5 ? floor.low : floor.high}
          opacity={0.4}
        />,
      );
    }
  }
  return <>{parts}</>;
}

/* ------------------------------------------------------------------ *
 * Cabinets
 * ------------------------------------------------------------------ */

type BoxKind = "base" | "base-pair" | "sink-base" | "door" | "door-pair";

function CabinetBox({
  x,
  y,
  w,
  h,
  cab,
  hw,
  kind,
  seed,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  cab: Cabinet;
  hw: Hardware;
  kind: BoxKind;
  seed: string;
}) {
  const g = 0.125; // reveal between fronts
  const fronts: {
    x: number;
    y: number;
    w: number;
    h: number;
    type: "drawer" | "door" | "false";
    hinge?: "l" | "r";
  }[] = [];
  const pair =
    kind === "base-pair" || kind === "door-pair" || kind === "sink-base";
  const hasDrawer =
    kind === "base" || kind === "base-pair" || kind === "sink-base";
  const drawerH = hasDrawer ? 6 : 0;
  if (hasDrawer) {
    fronts.push({
      x: x + g,
      y: y + g,
      w: w - 2 * g,
      h: drawerH - 2 * g,
      type: kind === "sink-base" ? "false" : "drawer",
    });
  }
  const dy = y + drawerH + g;
  const dh = h - drawerH - 2 * g;
  if (pair) {
    const half = (w - 3 * g) / 2;
    fronts.push({ x: x + g, y: dy, w: half, h: dh, type: "door", hinge: "l" });
    fronts.push({
      x: x + 2 * g + half,
      y: dy,
      w: half,
      h: dh,
      type: "door",
      hinge: "r",
    });
  } else {
    fronts.push({
      x: x + g,
      y: dy,
      w: w - 2 * g,
      h: dh,
      type: "door",
      hinge: "l",
    });
  }
  const upper = kind === "door" || kind === "door-pair";
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={shade(cab.hex, -0.5)} />
      {fronts.map((f, i) => (
        <Front key={i} {...f} cab={cab} hw={hw} upper={upper} seed={seed + i} />
      ))}
    </g>
  );
}

function Front({
  x,
  y,
  w,
  h,
  type,
  hinge,
  cab,
  hw,
  upper,
  seed,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  type: "drawer" | "door" | "false";
  hinge?: "l" | "r";
  cab: Cabinet;
  hw: Hardware;
  upper: boolean;
  seed: string;
}) {
  const painted = /Painted/.test(cab.finish);
  const line =
    lightness(cab.hex) > 0.5 ? shade(cab.hex, -0.22) : shade(cab.hex, 0.18);
  const rnd = seeded(seed);
  const grain: ReactNode[] = [];
  if (!painted) {
    for (let i = 0; i < w / 0.9; i++) {
      const gx = x + rnd() * w;
      grain.push(
        <line
          key={i}
          x1={gx}
          x2={gx + (rnd() - 0.5) * 0.6}
          y1={y}
          y2={y + h}
          stroke={rnd() < 0.5 ? cab.low : cab.high}
          strokeWidth={0.15 + rnd() * 0.2}
          opacity={0.6}
        />,
      );
    }
  }
  /* The frame: shaker's is wide and plain, square doors narrower with a
     moulded edge, a raised panel adds the bevel's inner field. Drawers are
     drawn as a slab with a single frame line, as Blue Mountain builds them. */
  const isDoor = type === "door";
  const rail = cab.profile === "shaker" ? 2.5 : 2;
  const panel = isDoor && w > rail * 2 + 2 && h > rail * 2 + 2;
  const handle = (() => {
    if (type === "false") return null;
    const knob = type === "door";
    if (knob) {
      const kx = hinge === "l" ? x + w - 1.75 : x + 1.75;
      const ky = upper ? y + h - 2.25 : y + 2.25;
      return (
        <circle
          cx={kx}
          cy={ky}
          r={0.6}
          fill={hw.knob}
          stroke={shade(hw.knob, -0.35)}
          strokeWidth={0.12}
        />
      );
    }
    const len = hw.pullLength ?? 96 / 25.4;
    return (
      <rect
        x={x + w / 2 - len / 2 - 0.25}
        y={y + h / 2 - 0.25}
        width={len + 0.5}
        height={0.5}
        rx={0.25}
        fill={hw.pull}
        stroke={shade(hw.pull, -0.35)}
        strokeWidth={0.1}
      />
    );
  })();
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={cab.hex} />
      {grain.length > 0 && (
        <svg
          x={x}
          y={y}
          width={w}
          height={h}
          viewBox={`${x} ${y} ${w} ${h}`}
          overflow="hidden"
        >
          {grain}
        </svg>
      )}
      {panel && (
        <>
          <rect
            x={x + rail}
            y={y + rail}
            width={w - rail * 2}
            height={h - rail * 2}
            fill="none"
            stroke={line}
            strokeWidth={0.3}
          />
          {cab.profile !== "shaker" && (
            <rect
              x={x + rail + 0.4}
              y={y + rail + 0.4}
              width={w - rail * 2 - 0.8}
              height={h - rail * 2 - 0.8}
              fill="none"
              stroke={line}
              strokeWidth={0.15}
              opacity={0.7}
            />
          )}
          {cab.profile === "raised" && (
            <rect
              x={x + rail + 2}
              y={y + rail + 2}
              width={w - rail * 2 - 4}
              height={h - rail * 2 - 4}
              fill="none"
              stroke={line}
              strokeWidth={0.25}
            />
          )}
        </>
      )}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="none"
        stroke={shade(cab.hex, -0.35)}
        strokeWidth={0.15}
      />
      {handle}
    </g>
  );
}

/* ------------------------------------------------------------------ *
 * Appliances — the standard Whirlpool pair, in the chosen finish
 * ------------------------------------------------------------------ */

type Finish = (typeof APPLIANCES)[number]["id"];

function finishFill(f: Finish) {
  if (f === "black")
    return {
      body: "#1d1e20",
      edge: "#0c0c0d",
      handle: "#2c2d30",
      trim: "#3a3b3e",
    };
  if (f === "stainless")
    return {
      body: "#c4c7c9",
      edge: "#8e9396",
      handle: "#a9adb0",
      trim: "#2a2b2d",
    };
  return {
    body: "#f3f3f0",
    edge: "#b9bab6",
    handle: "#e2e2de",
    trim: "#d9d9d5",
  };
}

function Fridge({
  x,
  w,
  finish,
  Y,
}: {
  x: number;
  w: number;
  finish: Finish;
  Y: (h: number) => number;
}) {
  const f = finishFill(finish);
  const H = 66.25; // an 18 cu ft top-freezer stands about 66″
  const fw = w - 0.5;
  const freezer = H * 0.3;
  return (
    <g>
      <rect
        x={x + 0.25}
        y={Y(H)}
        width={fw}
        height={H}
        rx={1}
        fill={f.body}
        stroke={f.edge}
        strokeWidth={0.3}
      />
      <line
        x1={x + 0.25}
        x2={x + 0.25 + fw}
        y1={Y(H - freezer)}
        y2={Y(H - freezer)}
        stroke={f.edge}
        strokeWidth={0.35}
      />
      <rect
        x={x + fw - 2}
        y={Y(H - 3)}
        width={1}
        height={freezer - 6}
        rx={0.5}
        fill={f.handle}
        stroke={f.edge}
        strokeWidth={0.15}
      />
      <rect
        x={x + fw - 2}
        y={Y(H - freezer - 3)}
        width={1}
        height={18}
        rx={0.5}
        fill={f.handle}
        stroke={f.edge}
        strokeWidth={0.15}
      />
      <rect
        x={x + 0.25}
        y={Y(4)}
        width={fw}
        height={4}
        fill={shade(f.body, -0.15)}
      />
    </g>
  );
}

function Range({
  x,
  w,
  finish,
  Y,
}: {
  x: number;
  w: number;
  finish: Finish;
  Y: (h: number) => number;
}) {
  const f = finishFill(finish);
  /* A generic freestanding range: the model's own details are not drawn. */
  const glass = "#1a1b1d";
  return (
    <g>
      <rect
        x={x + 0.25}
        y={Y(COUNTER)}
        width={w - 0.5}
        height={COUNTER}
        fill={f.body}
        stroke={f.edge}
        strokeWidth={0.3}
      />
      {/* Backguard with controls. */}
      <rect
        x={x + 0.25}
        y={Y(COUNTER + 8)}
        width={w - 0.5}
        height={8}
        fill={f.body}
        stroke={f.edge}
        strokeWidth={0.3}
      />
      <rect
        x={x + w / 2 - 3}
        y={Y(COUNTER + 6)}
        width={6}
        height={3}
        rx={0.3}
        fill={glass}
      />
      {[-11, -7, 7, 11].map((d) => (
        <circle
          key={d}
          cx={x + w / 2 + d}
          cy={Y(COUNTER + 4)}
          r={1.2}
          fill={f.trim}
          stroke={f.edge}
          strokeWidth={0.15}
        />
      ))}
      {/* Grates, edge-on. */}
      <rect
        x={x + 1}
        y={Y(COUNTER + 1)}
        width={w - 2}
        height={1}
        fill="#2a2a2a"
      />
      {/* Oven door and window. */}
      <rect
        x={x + 1}
        y={Y(COUNTER - 2)}
        width={w - 2}
        height={24}
        rx={0.6}
        fill={f.body}
        stroke={f.edge}
        strokeWidth={0.25}
      />
      <rect
        x={x + 4}
        y={Y(COUNTER - 7)}
        width={w - 8}
        height={13}
        rx={0.5}
        fill={glass}
      />
      <rect
        x={x + 3}
        y={Y(COUNTER - 3.5)}
        width={w - 6}
        height={1}
        rx={0.5}
        fill={f.handle}
        stroke={f.edge}
        strokeWidth={0.15}
      />
      {/* Storage drawer. */}
      <rect
        x={x + 1}
        y={Y(9)}
        width={w - 2}
        height={7}
        rx={0.4}
        fill={f.body}
        stroke={f.edge}
        strokeWidth={0.25}
      />
    </g>
  );
}

function Hood({
  x,
  y,
  w,
  finish,
}: {
  x: number;
  y: number;
  w: number;
  finish: Finish;
}) {
  /* Pine Grove's standard hood is a white 30″ vented Broan. The packages do
     not say the hood changes with them, so it stays white. */
  void finish;
  const f = finishFill("white");
  return (
    <g>
      <path
        d={`M${x} ${y} h${w} v4 l-1 2 h${-(w - 2)} l-1 -2 z`}
        fill={f.body}
        stroke={f.edge}
        strokeWidth={0.3}
      />
      <circle cx={x + 3} cy={y + 3} r={0.5} fill={f.trim} />
    </g>
  );
}

function Faucet({ x, y }: { x: number; y: number }) {
  /* Standard: a single-lever faucet with side sprayer, chrome. */
  const chrome = "#b8bcbf";
  return (
    <g stroke="#7e8387" strokeWidth={0.15}>
      <rect x={x - 1} y={y - 2.5} width={2} height={2.5} fill={chrome} />
      <path
        d={`M${x - 0.4} ${y - 2.5} v-5 q0 -1.5 1.5 -1.5 h4 v1 h-3.5 q-0.8 0 -0.8 0.8 v4.7 z`}
        fill={chrome}
      />
      <rect
        x={x - 3}
        y={y - 4.2}
        width={2.6}
        height={0.6}
        rx={0.3}
        fill={chrome}
      />
      <rect x={x + 5.5} y={y - 2} width={1} height={2} fill={chrome} />
    </g>
  );
}

/* ------------------------------------------------------------------ *
 * Material board — each surface at a size where its figure reads
 * ------------------------------------------------------------------ */

export function MaterialBoard({ choices }: { choices: KitchenChoices }) {
  const uid = useId().replace(/:/g, "");
  const cab = findIn(CABINETS, choices.cabinet)!;
  const hw = findIn(HARDWARE, choices.hardware)!;
  const top = findIn(COUNTERTOPS, choices.countertop)!;
  const tile = findIn(TILES, choices.backsplash);
  const grout = GROUT.find((g) => g.id === choices.grout)!;
  const floor = findIn(FLOORS, choices.floor)!;
  const wall = findIn(WALLS, choices.wall)!;
  const tiles: { label: string; m: Material; node: ReactNode }[] = [
    {
      label: "Cabinet door",
      m: cab,
      node: (
        <svg viewBox="-1 -1 17 25" className="h-full w-full">
          <Front
            x={0}
            y={0}
            w={15}
            h={23}
            type="door"
            hinge="r"
            cab={cab}
            hw={hw}
            upper={false}
            seed={uid + "d"}
          />
        </svg>
      ),
    },
    {
      label: "Countertop",
      m: top,
      node: (
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <Surface x={0} y={0} w={24} h={24} m={top} seed={uid + "c"} />
        </svg>
      ),
    },
    {
      label: tile ? "Backsplash" : "Backsplash (4″, matching)",
      m: tile ?? top,
      node: (
        <svg viewBox="0 0 24 24" className="h-full w-full">
          {tile ? (
            <TileField
              x={0}
              y={0}
              w={24}
              h={24}
              tile={tile}
              grout={grout.hex}
              seed={uid + "b"}
            />
          ) : (
            <Surface x={0} y={0} w={24} h={24} m={top} seed={uid + "b"} />
          )}
        </svg>
      ),
    },
    {
      label: "Floor",
      m: floor,
      node: (
        <svg viewBox="0 0 48 48" className="h-full w-full">
          <FloorPattern w={48} h={48} floor={floor} seed={uid + "f"} />
        </svg>
      ),
    },
    {
      label: "Walls",
      m: wall,
      node: (
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <rect width={24} height={24} fill={wall.hex} />
        </svg>
      ),
    },
  ];
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
      {tiles.map((t) => (
        <li key={t.label} className="text-xs">
          <div className="aspect-square overflow-hidden rounded-card border border-line bg-paper">
            {t.node}
          </div>
          <p className="mt-1.5 font-medium text-ink">{t.label}</p>
          <p className="text-muted">{t.m.label}</p>
        </li>
      ))}
    </ul>
  );
}
