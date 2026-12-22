"use client";

import { useId, type ReactNode } from "react";
import {
  BOARD_AND_BATTEN,
  DOOR_COLOURS,
  LINEALS,
  SHAKES,
  SHINGLES,
  SHUTTERS,
  SIDING,
  TRIM,
  findSwatch,
  groupOf,
  type DoorStyle,
} from "@/lib/customiser/exterior";
import type { ExteriorChoices } from "@/lib/customiser/choices";
import type { Opening } from "@/lib/customiser/openings.generated";
import { ftIn } from "@/lib/customiser/units";
import type { PlanSpec } from "@/lib/customiser/plan";
import { lightness, shade } from "@/lib/customiser/colour";

/**
 * One elevation of a Pine Grove plan, drawn to scale.
 *
 * The unit is the inch. What is a measurement and what is not:
 *
 *  - Wall length, box width, sidewall height, roof pitch and the rise it
 *    makes, the 15″ shutters, the 3′0″ × 6′8″ door and the 4″ siding courses
 *    are Pine Grove's published figures, drawn exactly.
 *  - Window and door positions and window widths are read off Pine Grove's
 *    floor-plan drawing (`scripts/extract-openings.py`). Window heights come
 *    from the size printed beside each window, where it could be read; the
 *    rest are drawn 60″ tall and counted in the caption.
 *  - The height of the floor above the ground depends on the site, not the
 *    plan. It is drawn at 30″ and the skirting is drawn plain and grey,
 *    because it is site work rather than a Pine Grove option.
 *  - Window heads are drawn level with the door head.
 */

export type View = "front" | "rear" | "left" | "right";

const FLOOR = 30; // floor above grade, site-dependent — see above
const HEAD = 80; // window and door head height above the floor
const FASCIA = 6; // Pine Grove: 6″ fascia and soffit
const EAVE = 6; // eave and rake projection past the wall
const SHUTTER = 15;
const DEFAULT_WINDOW_H = 60;

export function Elevation({
  spec,
  choices,
  view,
  className,
  showDimensions = true,
}: {
  spec: PlanSpec;
  choices: ExteriorChoices;
  view: View;
  className?: string;
  showDimensions?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const id = (s: string) => `${uid}-${s}`;

  const longSide = view === "front" || view === "rear";
  const drawn = spec.openings;
  /* The drawing's own wall lengths, where the plan was read; otherwise the
     published box dimensions. They agree to within the 3% the extractor
     checks for. */
  const lengthFt = drawn?.length ?? spec.length;
  const widthFt = drawn?.width ?? spec.boxWidth;
  const wallW = (longSide ? lengthFt : widthFt) * 12;
  const sw = choices.sidewall;
  const rise = ((widthFt * 12) / 2) * (choices.pitch / 12);
  /* Pine Grove lists its single sections by nominal width; the drawings that
     could be read put the floor about 8″ narrower. Unread, the listed width
     is drawn and labelled as nominal. */
  const nominalWidth = !drawn && spec.sections === "single" && !longSide;
  const eaveY = FLOOR + sw;
  const ridgeY = eaveY + FASCIA + rise;

  const sidingSw = findSwatch(SIDING, choices.siding)!;
  const sidingProfile = groupOf(SIDING, choices.siding)!.profile;
  const trim = findSwatch([TRIM], choices.trim)!.hex;
  const roofSw = findSwatch(SHINGLES, choices.roof)!;
  const architectural = choices.roof !== "roof-3tab";
  const shutter = findSwatch([SHUTTERS], choices.shutters)!.hex;
  const lineal =
    choices.lineals === "none"
      ? undefined
      : findSwatch([LINEALS], choices.lineals)!.hex;
  const doorHex = findSwatch(DOOR_COLOURS, choices.doorColour)!.hex;
  const accent =
    choices.accent === "shakes"
      ? findSwatch([SHAKES], choices.accentColour)
      : choices.accent === "board-and-batten"
        ? findSwatch([BOARD_AND_BATTEN], choices.accentColour)
        : undefined;

  const openings: Opening[] = drawn?.elev[view] ?? [];

  /* Margins for the dimension strings. */
  const padL = showDimensions ? 40 : 14;
  const padR = 14;
  const padT = 16;
  const padB = showDimensions ? 34 : 8;
  const x0 = -EAVE - padL;
  const totalW = wallW + 2 * EAVE + padL + padR;
  const top = longSide ? ridgeY + 4 : ridgeY + 6;
  const totalH = top + padT + padB;
  /* SVG y runs down; heights here run up from the ground. */
  const Y = (h: number) => top + padT - h;
  const lineCol = "rgba(20,22,24,0.55)";

  /* ---------- wall surface ---------- */
  const wallFill = `url(#${id("siding")})`;
  const sidingLine =
    lightness(sidingSw.hex) > 0.5
      ? shade(sidingSw.hex, -0.22)
      : shade(sidingSw.hex, -0.35);
  const sidingHi = shade(sidingSw.hex, 0.12);

  /* ---------- openings ---------- */
  const isEntry = (o: Opening) => o.type === "door" && o.entry;
  const windows = openings.filter((o) => o.type === "window");
  /* Mulled windows share shutters: group units no more than 6″ apart. */
  const groups: Opening[][] = [];
  for (const w of windows) {
    const g = groups[groups.length - 1];
    const prev = g?.[g.length - 1];
    if (prev && w.at * 12 - (prev.at * 12 + prev.w) <= 6) g.push(w);
    else groups.push([w]);
  }
  /* Pine Grove: shutters on the front-door side and the right gable end. */
  const shuttered = view === "front" || view === "right";
  const occupied = openings.map((o) => ({
    o,
    a: o.at * 12 - (lineal ? 5 : 1),
    b: o.at * 12 + o.w + (lineal ? 5 : 1),
  }));
  /* A shutter fits where it clears the wall's ends and every OTHER opening. */
  const fits = (a: number, b: number, own: Opening[]) =>
    a >= 4 &&
    b <= wallW - 4 &&
    !occupied.some((r) => !own.includes(r.o) && a < r.b && b > r.a);

  const els: ReactNode[] = [];

  groups.forEach((g, gi) => {
    const gx0 = g[0].at * 12;
    const gx1 = g[g.length - 1].at * 12 + g[g.length - 1].w;
    const h = g[0].h ?? DEFAULT_WINDOW_H;
    const yTop = FLOOR + HEAD;
    if (shuttered && h >= 36) {
      const off = lineal ? 3 : 0.5;
      const L = [gx0 - off - SHUTTER, gx0 - off];
      const R = [gx1 + off, gx1 + off + SHUTTER];
      if (fits(L[0], L[1], g) && fits(R[0], R[1], g)) {
        for (const [a] of [L, R]) {
          els.push(
            <Shutter
              key={`sh-${gi}-${a}`}
              x={a}
              y={Y(yTop)}
              h={h}
              colour={shutter}
            />,
          );
        }
      }
    }
    g.forEach((w, wi) => {
      const wh = w.h ?? DEFAULT_WINDOW_H;
      els.push(
        <WindowUnit
          key={`w-${gi}-${wi}`}
          x={w.at * 12}
          y={Y(yTop)}
          w={w.w}
          h={wh}
          lineal={lineal}
          trim={trim}
          glassId={id("glass")}
          unverified={w.h === null}
        />,
      );
    });
  });

  openings
    .filter((o) => o.type === "door")
    .forEach((d, i) => {
      const style: DoorStyle = isEntry(d) ? choices.door : "2-lite";
      const colour = isEntry(d) ? doorHex : "#fffef9";
      const x = d.at * 12;
      els.push(
        <g key={`d-${i}`}>
          {lineal && (
            <rect
              x={x - 5}
              y={Y(FLOOR + HEAD + 5)}
              width={d.w + 10}
              height={HEAD + 5}
              fill={lineal}
              stroke={lineCol}
              strokeWidth={0.3}
            />
          )}
          <rect
            x={x - 1.5}
            y={Y(FLOOR + HEAD + 1.5)}
            width={d.w + 3}
            height={HEAD + 1.5}
            fill="#f4f3ee"
            stroke={lineCol}
            strokeWidth={0.3}
          />
          <g
            transform={`translate(${x} ${Y(FLOOR + HEAD)}) scale(${d.w / 36} 1)`}
          >
            <Door style={style} colour={colour} glassId={id("glass")} />
          </g>
          {/* Pine Grove: an exterior light at each entrance door. */}
          <Lantern x={x - (lineal ? 13 : 10)} y={Y(FLOOR + 66)} />
        </g>,
      );
    });

  /* ---------- roof ---------- */
  const roofTop = shade(roofSw.hex, 0.06);
  let roof: ReactNode;
  let gable: ReactNode = null;
  if (longSide) {
    /* The roof plane, seen square-on: from the fascia up to the ridge. */
    roof = (
      <g>
        <rect
          x={-EAVE}
          y={Y(ridgeY)}
          width={wallW + 2 * EAVE}
          height={ridgeY - eaveY - FASCIA}
          fill={`url(#${id("roof")})`}
        />
        <rect
          x={-EAVE}
          y={Y(ridgeY + 1.5)}
          width={wallW + 2 * EAVE}
          height={2.5}
          fill={shade(roofSw.hex, -0.25)}
        />
        <rect
          x={-EAVE}
          y={Y(eaveY + FASCIA)}
          width={wallW + 2 * EAVE}
          height={FASCIA}
          fill={trim}
          stroke={lineCol}
          strokeWidth={0.4}
        />
        {/* soffit shadow on the wall under the eave */}
        <rect
          x={0}
          y={Y(eaveY)}
          width={wallW}
          height={5}
          fill="rgba(0,0,0,0.16)"
        />
      </g>
    );
  } else {
    const mid = wallW / 2;
    const slope = rise / mid;
    const ext = EAVE;
    const tri = `M0 ${Y(eaveY)} L${mid} ${Y(eaveY + rise)} L${wallW} ${Y(eaveY)} Z`;
    /* Rake: a 6″ board along each slope, overhanging the wall. */
    const lx = -ext;
    const rx = wallW + ext;
    const yAt = (x: number) => eaveY + slope * (mid - Math.abs(mid - x));
    roof = (
      <g>
        {/* shingle edge above the rake */}
        <path
          d={`M${lx} ${Y(yAt(lx) + FASCIA + 1)} L${mid} ${Y(yAt(mid) + FASCIA + 1 + 3)} L${rx} ${Y(yAt(rx) + FASCIA + 1)} L${rx} ${Y(yAt(rx) + FASCIA + 4)} L${mid} ${Y(yAt(mid) + FASCIA + 7)} L${lx} ${Y(yAt(lx) + FASCIA + 4)} Z`}
          fill={roofTop}
        />
        <path
          d={`M${lx} ${Y(yAt(lx))} L${mid} ${Y(yAt(mid))} L${rx} ${Y(yAt(rx))} L${rx} ${Y(yAt(rx) + FASCIA + 1)} L${mid} ${Y(yAt(mid) + FASCIA + 1)} L${lx} ${Y(yAt(lx) + FASCIA + 1)} Z`}
          fill={trim}
          stroke={lineCol}
          strokeWidth={0.4}
        />
      </g>
    );
    gable = (
      <g>
        <path d={tri} fill={accent ? `url(#${id("accent")})` : wallFill} />
        {accent && (
          /* frieze board where the accent meets the lap siding */
          <rect
            x={0}
            y={Y(eaveY + 3)}
            width={wallW}
            height={3}
            fill={trim}
            stroke={lineCol}
            strokeWidth={0.3}
          />
        )}
        <path d={tri} fill="none" stroke={lineCol} strokeWidth={0.4} />
      </g>
    );
  }

  /* ---------- dimensions ---------- */
  const dims: ReactNode[] = [];
  if (showDimensions) {
    const dy = Y(-14);
    dims.push(
      <g
        key="len"
        fontSize={7}
        fill="#5b5e63"
        stroke="none"
        fontFamily="ui-monospace, monospace"
      >
        <line
          x1={0}
          x2={wallW}
          y1={dy}
          y2={dy}
          stroke="#5b5e63"
          strokeWidth={0.5}
        />
        <line
          x1={0}
          x2={0}
          y1={dy - 4}
          y2={dy + 4}
          stroke="#5b5e63"
          strokeWidth={0.5}
        />
        <line
          x1={wallW}
          x2={wallW}
          y1={dy - 4}
          y2={dy + 4}
          stroke="#5b5e63"
          strokeWidth={0.5}
        />
        <text x={wallW / 2} y={dy - 2.5} textAnchor="middle">
          {ftIn(Math.round(wallW))}
          {nominalWidth ? " nominal" : ""}
        </text>
      </g>,
    );
    const dx = -EAVE - 16;
    dims.push(
      <g
        key="wall"
        fontSize={7}
        fill="#5b5e63"
        fontFamily="ui-monospace, monospace"
      >
        <line
          x1={dx}
          x2={dx}
          y1={Y(FLOOR)}
          y2={Y(eaveY)}
          stroke="#5b5e63"
          strokeWidth={0.5}
        />
        <line
          x1={dx - 4}
          x2={dx + 4}
          y1={Y(FLOOR)}
          y2={Y(FLOOR)}
          stroke="#5b5e63"
          strokeWidth={0.5}
        />
        <line
          x1={dx - 4}
          x2={dx + 4}
          y1={Y(eaveY)}
          y2={Y(eaveY)}
          stroke="#5b5e63"
          strokeWidth={0.5}
        />
        <text
          transform={`translate(${dx - 3} ${Y(FLOOR + sw / 2)}) rotate(-90)`}
          textAnchor="middle"
        >
          {ftIn(sw)} wall
        </text>
      </g>,
    );
    if (!longSide) {
      const mid = wallW / 2;
      dims.push(
        <g
          key="pitch"
          fontSize={8}
          fill="#2b2d31"
          fontFamily="ui-monospace, monospace"
        >
          <text
            x={mid * 0.42}
            y={Y(eaveY + rise * 0.42 + 16)}
            textAnchor="middle"
          >
            {choices.pitch}/12
          </text>
        </g>,
      );
    }
  }

  const accentLine = accent
    ? lightness(accent.hex) > 0.5
      ? shade(accent.hex, -0.25)
      : shade(accent.hex, -0.4)
    : "";

  return (
    <svg
      viewBox={`${x0} 0 ${totalW} ${totalH}`}
      className={className}
      role="img"
      aria-label={`${view === "front" ? "Front" : view === "rear" ? "Rear" : view === "left" ? "Left end" : "Right end"} elevation, ${ftIn(Math.round(wallW))} wide`}
      shapeRendering="geometricPrecision"
    >
      <defs>
        <pattern
          id={id("siding")}
          width={96}
          height={4}
          patternUnits="userSpaceOnUse"
          y={Y(FLOOR) % 4}
        >
          <rect width={96} height={4} fill={sidingSw.hex} />
          {sidingProfile === "dutch-lap-4" ? (
            <>
              {/* Dutch lap: the cove at the top of each course */}
              <rect
                y={0}
                width={96}
                height={1.3}
                fill={sidingHi}
                opacity={0.55}
              />
              <rect
                y={1.3}
                width={96}
                height={0.35}
                fill={sidingLine}
                opacity={0.35}
              />
              <rect
                y={3.55}
                width={96}
                height={0.45}
                fill={sidingLine}
                opacity={0.85}
              />
            </>
          ) : (
            <>
              <rect
                y={0}
                width={96}
                height={2}
                fill={sidingHi}
                opacity={0.25}
              />
              <rect
                y={3.5}
                width={96}
                height={0.5}
                fill={sidingLine}
                opacity={0.85}
              />
            </>
          )}
        </pattern>
        {accent && choices.accent === "shakes" && (
          <pattern
            id={id("accent")}
            width={24}
            height={14}
            patternUnits="userSpaceOnUse"
          >
            <rect width={24} height={14} fill={accent.hex} />
            {[0, 7].map((yy, row) =>
              [0, 6.5, 13, 18.5].map((xx) => (
                <rect
                  key={`${row}-${xx}`}
                  x={(xx + row * 3.5) % 24}
                  y={yy + 6.3}
                  width={0.5}
                  height={0.7}
                  fill={accentLine}
                />
              )),
            )}
            <rect
              y={6.3}
              width={24}
              height={0.7}
              fill={accentLine}
              opacity={0.8}
            />
            <rect
              y={13.3}
              width={24}
              height={0.7}
              fill={accentLine}
              opacity={0.8}
            />
            {[0, 7].map((yy, row) =>
              [3, 9.5, 15, 21].map((xx) => (
                <rect
                  key={`v-${row}-${xx}`}
                  x={(xx + row * 3.25) % 24}
                  y={yy}
                  width={0.45}
                  height={7}
                  fill={accentLine}
                  opacity={0.6}
                />
              )),
            )}
          </pattern>
        )}
        {accent && choices.accent === "board-and-batten" && (
          <pattern
            id={id("accent")}
            width={12}
            height={12}
            patternUnits="userSpaceOnUse"
          >
            <rect width={12} height={12} fill={accent.hex} />
            <rect x={0} width={1.6} height={12} fill={shade(accent.hex, 0.1)} />
            <rect
              x={1.6}
              width={0.5}
              height={12}
              fill={accentLine}
              opacity={0.8}
            />
          </pattern>
        )}
        <pattern
          id={id("roof")}
          width={36}
          height={longSide ? 10 : 5}
          patternUnits="userSpaceOnUse"
        >
          <rect width={36} height={10} fill={roofSw.hex} />
          {architectural ? (
            <>
              <rect
                x={2}
                y={0}
                width={9}
                height={5}
                fill={shade(roofSw.hex, -0.22)}
              />
              <rect
                x={20}
                y={0}
                width={6}
                height={5}
                fill={shade(roofSw.hex, 0.14)}
              />
              <rect
                x={11}
                y={5}
                width={8}
                height={5}
                fill={shade(roofSw.hex, 0.1)}
              />
              <rect
                x={28}
                y={5}
                width={7}
                height={5}
                fill={shade(roofSw.hex, -0.18)}
              />
              <rect
                y={4.6}
                width={36}
                height={0.6}
                fill={shade(roofSw.hex, -0.35)}
              />
              <rect
                y={9.6}
                width={36}
                height={0.6}
                fill={shade(roofSw.hex, -0.35)}
              />
            </>
          ) : (
            <>
              <rect
                y={4.5}
                width={36}
                height={0.6}
                fill={shade(roofSw.hex, -0.3)}
              />
              <rect
                y={9.5}
                width={36}
                height={0.6}
                fill={shade(roofSw.hex, -0.3)}
              />
              <rect
                x={12}
                y={0}
                width={0.5}
                height={5}
                fill={shade(roofSw.hex, -0.3)}
              />
              <rect
                x={30}
                y={5}
                width={0.5}
                height={5}
                fill={shade(roofSw.hex, -0.3)}
              />
            </>
          )}
        </pattern>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7d8f9c" />
          <stop offset="0.45" stopColor="#4c5c69" />
          <stop offset="0.55" stopColor="#5f7180" />
          <stop offset="1" stopColor="#3b4853" />
        </linearGradient>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* ground */}
      <rect x={x0} y={Y(0)} width={totalW} height={1} fill="#8a8f84" />

      {/* skirting — site work, drawn neutral */}
      <rect
        x={2}
        y={Y(FLOOR)}
        width={wallW - 4}
        height={FLOOR}
        fill="#cfccc4"
      />
      {Array.from({ length: Math.floor(wallW / 16) }, (_, i) => (
        <rect
          key={i}
          x={2 + i * 16}
          y={Y(FLOOR)}
          width={0.4}
          height={FLOOR}
          fill="#b3afa6"
        />
      ))}

      {roof}

      {/* walls */}
      <rect x={0} y={Y(eaveY)} width={wallW} height={sw} fill={wallFill} />
      {gable}
      <rect
        x={0}
        y={Y(eaveY)}
        width={wallW}
        height={sw}
        fill={`url(#${id("sky")})`}
      />
      {longSide && (
        <rect
          x={0}
          y={Y(eaveY)}
          width={wallW}
          height={5}
          fill="rgba(0,0,0,0.16)"
        />
      )}

      {/* corner posts */}
      <rect
        x={0}
        y={Y(eaveY)}
        width={4}
        height={sw}
        fill={trim}
        stroke={lineCol}
        strokeWidth={0.3}
      />
      <rect
        x={wallW - 4}
        y={Y(eaveY)}
        width={4}
        height={sw}
        fill={trim}
        stroke={lineCol}
        strokeWidth={0.3}
      />

      {els}

      {/* outline */}
      <rect
        x={0}
        y={Y(eaveY)}
        width={wallW}
        height={sw}
        fill="none"
        stroke={lineCol}
        strokeWidth={0.4}
      />

      {dims}
    </svg>
  );
}

/* ------------------------------------------------------------------ */

function WindowUnit({
  x,
  y,
  w,
  h,
  lineal,
  trim,
  glassId,
  unverified,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  lineal?: string;
  trim: string;
  glassId: string;
  unverified: boolean;
}) {
  const f = 2.25; // vinyl frame, white as standard
  const single = h <= 24; // transoms and small fixed units
  void trim;
  return (
    <g data-unverified={unverified || undefined}>
      {lineal && (
        <rect
          x={x - 3}
          y={y - 3}
          width={w + 6}
          height={h + 6}
          fill={lineal}
          stroke="rgba(0,0,0,0.35)"
          strokeWidth={0.3}
        />
      )}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="#fbfbf8"
        stroke="rgba(0,0,0,0.4)"
        strokeWidth={0.35}
      />
      {single ? (
        <rect
          x={x + f}
          y={y + f}
          width={w - 2 * f}
          height={h - 2 * f}
          fill={`url(#${glassId})`}
        />
      ) : (
        <>
          {/* single-hung: fixed upper sash, operable lower sash */}
          <rect
            x={x + f}
            y={y + f}
            width={w - 2 * f}
            height={h / 2 - f - 1}
            fill={`url(#${glassId})`}
          />
          <rect
            x={x + f}
            y={y + h / 2 + 1}
            width={w - 2 * f}
            height={h / 2 - f - 1}
            fill={`url(#${glassId})`}
          />
          <rect
            x={x + f - 0.4}
            y={y + h / 2 - 1}
            width={w - 2 * f + 0.8}
            height={2}
            fill="#f2f2ee"
            stroke="rgba(0,0,0,0.25)"
            strokeWidth={0.25}
          />
        </>
      )}
      {/* a reflection, so glass reads as glass */}
      <path
        d={`M${x + f} ${y + f + h * 0.18} L${x + f + w * 0.28} ${y + f} L${x + f + w * 0.4} ${y + f} L${x + f} ${y + f + h * 0.28} Z`}
        fill="#ffffff"
        opacity={0.12}
      />
      {/* sill */}
      <rect
        x={x - 1.5}
        y={y + h}
        width={w + 3}
        height={1.5}
        fill="#f0efe9"
        stroke="rgba(0,0,0,0.3)"
        strokeWidth={0.25}
      />
    </g>
  );
}

function Shutter({
  x,
  y,
  h,
  colour,
}: {
  x: number;
  y: number;
  h: number;
  colour: string;
}) {
  const line =
    lightness(colour) > 0.5 ? shade(colour, -0.25) : shade(colour, 0.18);
  const ph = (h - 7.5) / 2;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={SHUTTER}
        height={h}
        fill={colour}
        stroke="rgba(0,0,0,0.45)"
        strokeWidth={0.35}
      />
      {/* raised panels */}
      <rect
        x={x + 2.5}
        y={y + 2.5}
        width={SHUTTER - 5}
        height={ph}
        fill="none"
        stroke={line}
        strokeWidth={0.6}
      />
      <rect
        x={x + 2.5}
        y={y + 5 + ph}
        width={SHUTTER - 5}
        height={ph}
        fill="none"
        stroke={line}
        strokeWidth={0.6}
      />
    </g>
  );
}

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 2.5} y={y - 6} width={5} height={1.2} fill="#2a2a2a" />
      <rect
        x={x - 2}
        y={y - 4.8}
        width={4}
        height={6.5}
        fill="#f3e7b6"
        stroke="#2a2a2a"
        strokeWidth={0.6}
      />
      <rect x={x - 1.4} y={y + 1.7} width={2.8} height={1.6} fill="#2a2a2a" />
    </g>
  );
}

/* ------------------------------------------------------------------ *
 * Door slabs — 36″ × 80″, drawn from Pine Grove's product photographs
 * (/exterior-doors). Local coordinates: x 0–36, y 0–80, top down.
 * ------------------------------------------------------------------ */

/** A door on its own, for the style picker. */
export function DoorPreview({
  style,
  colour,
  className,
}: {
  style: DoorStyle;
  colour: string;
  className?: string;
}) {
  const gid = useId().replace(/:/g, "") + "-g";
  return (
    <svg viewBox="-2 -2 40 84" className={className} aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7d8f9c" />
          <stop offset="1" stopColor="#3b4853" />
        </linearGradient>
      </defs>
      <Door style={style} colour={colour} glassId={gid} />
    </svg>
  );
}

function Door({
  style,
  colour,
  glassId,
}: {
  style: DoorStyle;
  colour: string;
  glassId: string;
}) {
  const line =
    lightness(colour) > 0.45 ? shade(colour, -0.22) : shade(colour, 0.2);
  const P = (
    x: number,
    y: number,
    w: number,
    h: number,
    k?: string | number,
  ) => (
    <g key={k ?? `${x}-${y}`}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={shade(colour, lightness(colour) > 0.45 ? -0.04 : 0.05)}
        stroke={line}
        strokeWidth={0.5}
      />
      <rect
        x={x + 1.4}
        y={y + 1.4}
        width={w - 2.8}
        height={h - 2.8}
        fill="none"
        stroke={line}
        strokeWidth={0.35}
        opacity={0.8}
      />
    </g>
  );
  const G = (
    x: number,
    y: number,
    w: number,
    h: number,
    k?: string | number,
    frosted = false,
  ) => (
    <rect
      key={k ?? `g${x}-${y}`}
      x={x}
      y={y}
      width={w}
      height={h}
      fill={frosted ? "#c9d1d6" : `url(#${glassId})`}
      stroke={line}
      strokeWidth={0.5}
    />
  );
  const grid = (
    x: number,
    y: number,
    w: number,
    h: number,
    cols: number,
    rows: number,
  ) => {
    const out: ReactNode[] = [G(x, y, w, h, "grid")];
    for (let i = 1; i < cols; i++)
      out.push(
        <rect
          key={`c${i}`}
          x={x + (w / cols) * i - 0.5}
          y={y}
          width={1}
          height={h}
          fill={colour}
        />,
      );
    for (let j = 1; j < rows; j++)
      out.push(
        <rect
          key={`r${j}`}
          x={x}
          y={y + (h / rows) * j - 0.5}
          width={w}
          height={1}
          fill={colour}
        />,
      );
    return out;
  };
  const two = (y: number, h: number) => [
    P(4.5, y, 12, h, `l${y}`),
    P(19.5, y, 12, h, `r${y}`),
  ];
  let body: ReactNode[] = [];
  switch (style) {
    case "6-panel":
      body = [...two(5, 13), ...two(22, 26), ...two(52, 23)];
      break;
    case "2-lite":
      body = [
        G(5.5, 6, 10, 7, "a"),
        G(20.5, 6, 10, 7, "b"),
        ...two(22, 26),
        ...two(52, 23),
      ];
      break;
    case "9-lite":
      body = [...grid(5, 5, 26, 33, 3, 3), ...two(46, 29)];
      break;
    case "15-lite":
      body = grid(5, 5, 26, 70, 3, 5);
      break;
    case "full-glass":
      body = [G(5, 5, 26, 70)];
      break;
    case "4-panel-sunburst":
      body = [
        <path
          key="fan"
          d="M6 22 A12 12 0 0 1 30 22 Z"
          fill={`url(#${glassId})`}
          stroke={line}
          strokeWidth={0.5}
        />,
        ...[0.2, 0.4, 0.6, 0.8].map((t) => (
          <line
            key={t}
            x1={18}
            y1={22}
            x2={18 - 12 * Math.cos(Math.PI * t)}
            y2={22 - 12 * Math.sin(Math.PI * t)}
            stroke={colour}
            strokeWidth={1}
          />
        )),
        ...two(28, 22),
        ...two(54, 21),
      ];
      break;
    case "4-lite-4-panel":
      body = [
        ...[0, 1, 2, 3].map((i) => G(5.5 + i * 6.5, 5, 5, 6, `q${i}`)),
        ...two(16, 28),
        ...two(50, 25),
      ];
      break;
    case "prairie":
      body = [
        G(5, 5, 26, 52, "p"),
        <rect
          key="pi"
          x={9}
          y={9}
          width={18}
          height={44}
          fill="none"
          stroke={colour}
          strokeWidth={1}
        />,
        <line
          key="p1"
          x1={5}
          x2={31}
          y1={13}
          y2={13}
          stroke={colour}
          strokeWidth={1}
        />,
        <line
          key="p2"
          x1={13}
          x2={13}
          y1={5}
          y2={57}
          stroke={colour}
          strokeWidth={1}
        />,
        <line
          key="p3"
          x1={23}
          x2={23}
          y1={5}
          y2={57}
          stroke={colour}
          strokeWidth={1}
        />,
        P(5, 62, 26, 13, "pb"),
      ];
      break;
    case "half-glass-round-top":
      body = [
        <path
          key="rt"
          d="M7 36 L7 17 A11 11 0 0 1 29 17 L29 36 Z"
          fill="#c9d1d6"
          stroke={line}
          strokeWidth={0.5}
        />,
        <path
          key="dec"
          d="M18 12 L22 22 L18 32 L14 22 Z"
          fill="none"
          stroke="#8c9399"
          strokeWidth={0.6}
        />,
        ...two(44, 31),
      ];
      break;
    case "2-panel-half-lite":
      body = [G(5, 5, 26, 33, "h", true), ...two(44, 31)];
      break;
    case "three-quarter-lite":
      body = [G(5, 5, 26, 52, "t", true), ...two(62, 13)];
      break;
    case "three-quarter-twin-lite":
      body = [
        G(6, 5, 9, 50, "a", true),
        G(21, 5, 9, 50, "b", true),
        ...two(60, 15),
      ];
      break;
    case "cottage-half-lite":
      body = [
        G(5, 5, 26, 33, "c", true),
        P(5, 44, 26, 31, "cb"),
        ...Array.from({ length: 8 }, (_, i) => (
          <line
            key={`bd${i}`}
            x1={8 + i * 3}
            x2={8 + i * 3}
            y1={46}
            y2={73}
            stroke={line}
            strokeWidth={0.35}
          />
        )),
      ];
      break;
    case "8-panel-center-arch":
      body = [
        <path
          key="ca"
          d="M12 52 L12 14 A6 6 0 0 1 24 14 L24 52 Z"
          fill="#c9d1d6"
          stroke={line}
          strokeWidth={0.5}
        />,
        P(4, 5, 6, 30, "l1"),
        P(26, 5, 6, 30, "r1"),
        P(4, 38, 6, 14, "l2"),
        P(26, 38, 6, 14, "r2"),
        ...two(57, 18),
      ];
      break;
    case "craftsman":
      body = [
        G(5, 5, 26, 14, "cr", true),
        <rect
          key="sh"
          x={4}
          y={20}
          width={28}
          height={2.5}
          fill={shade(colour, -0.08)}
          stroke={line}
          strokeWidth={0.4}
        />,
        ...two(27, 48),
      ];
      break;
    case "arch-lite":
      body = [
        <path
          key="al"
          d="M6 38 L6 18 A12 12 0 0 1 30 18 L30 38 Z"
          fill="#c9d1d6"
          stroke={line}
          strokeWidth={0.5}
        />,
        ...two(44, 31),
      ];
      break;
    case "oval":
      body = [
        <ellipse
          key="ov"
          cx={18}
          cy={40}
          rx={11}
          ry={33}
          fill="#c9d1d6"
          stroke={line}
          strokeWidth={0.6}
        />,
      ];
      break;
  }
  return (
    <g>
      <rect
        x={0}
        y={0}
        width={36}
        height={80}
        fill={colour}
        stroke="rgba(0,0,0,0.5)"
        strokeWidth={0.4}
      />
      {body}
      {/* Schlage knob, satin nickel as standard; the deadbolt is optional and not drawn */}
      <circle
        cx={31.5}
        cy={42}
        r={1.4}
        fill="#b8b8b3"
        stroke="#6d6d6a"
        strokeWidth={0.3}
      />
    </g>
  );
}
