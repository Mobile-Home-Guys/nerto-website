"use client";

import { useEffect, useRef, useState } from "react";
import type { PhotoScene } from "@/lib/customiser/photo";
import { cx } from "../ui";

/**
 * One of Pine Grove's photographs, its regions repainted in chosen colours.
 *
 * Done in linear light, against the photograph's own white trim (see
 * scripts/build-photo-regions.py): a colour is drawn as the colour it measures
 * times the photograph's exposure, and each pixel keeps its own share of the
 * light — the shadow under a lap, the grain in a door. The photograph's other
 * pixels are never touched.
 */

const TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  TO_LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const STEPS = 4096;
const TO_SRGB = new Uint8ClampedArray(STEPS + 1);
for (let i = 0; i <= STEPS; i++) {
  const c = i / STEPS;
  TO_SRGB[i] = Math.round(
    255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055),
  );
}
const srgb = (v: number) =>
  TO_SRGB[v >= 1 ? STEPS : v <= 0 ? 0 : (v * STEPS) | 0];

const hexLin = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => TO_LIN[parseInt(h.slice(i, i + 2), 16)]) as [
    number,
    number,
    number,
  ];
};

type Region = {
  idx: Uint32Array;
  shade: Float32Array;
  cover: Float32Array;
  smooth?: Float32Array;
};
type Prepared = {
  base: ImageData;
  width: number;
  height: number;
  regions: Map<number, Region>;
};

/** One pass of a box blur of radius `r`, along x then y. */
function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let x = -r; x <= r; x++)
      acc += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / n;
      acc +=
        src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++)
      acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n;
      acc +=
        tmp[Math.min(h - 1, y + r + 1) * w + x] -
        tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/**
 * The region's light without its grain: a blur of the shading, taken over the
 * region alone. Paint hides the grain of the wood under it; it does not hide
 * the shadow under a door or the light from the window.
 */
function smoothShade(p: Prepared, r: Region) {
  if (r.smooth) return r.smooth;
  const { width: w, height: h } = p;
  let num = new Float32Array(w * h);
  let den = new Float32Array(w * h);
  for (let j = 0; j < r.idx.length; j++) {
    num[r.idx[j]] = r.shade[j];
    den[r.idx[j]] = 1;
  }
  for (let pass = 0; pass < 2; pass++) {
    num = boxBlur(num, w, h, 3);
    den = boxBlur(den, w, h, 3);
  }
  r.smooth = new Float32Array(r.idx.length);
  for (let j = 0; j < r.idx.length; j++)
    r.smooth[j] = num[r.idx[j]] / (den[r.idx[j]] || 1);
  return r.smooth;
}

async function bitmap(src: string) {
  const blob = await (await fetch(src)).blob();
  // The map's values are ids, not colours: no colour management on them.
  return createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
}

function pixels(img: ImageBitmap, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

async function prepare(scene: PhotoScene): Promise<Prepared> {
  const [photo, map] = await Promise.all([
    bitmap(scene.photo),
    bitmap(scene.map),
  ]);
  const { width: w, height: h } = scene;
  const base = pixels(photo, w, h);
  const ids = pixels(map, w, h).data;
  const px = base.data;

  const wanted = new Set(Object.values(scene.regions).map((r) => r!.id));
  const lists = new Map<number, number[]>();
  for (let i = 0, n = w * h; i < n; i++) {
    const id = ids[i * 4];
    if (!wanted.has(id)) continue;
    let l = lists.get(id);
    if (!l) lists.set(id, (l = []));
    l.push(i);
  }

  const regions: Prepared["regions"] = new Map();
  for (const [id, list] of lists) {
    const idx = Uint32Array.from(list);
    const lum = new Float32Array(idx.length);
    const cover = new Float32Array(idx.length);
    let sum = 0;
    for (let j = 0; j < idx.length; j++) {
      const o = idx[j] * 4;
      lum[j] = (TO_LIN[px[o]] + TO_LIN[px[o + 1]] + TO_LIN[px[o + 2]]) / 3;
      cover[j] = ids[o + 1] / 255;
      sum += lum[j];
    }
    const mean = sum / idx.length || 1;
    // A glint on a dark shutter can be many times its mean: capped, so a
    // light colour on it is not blown out to white.
    for (let j = 0; j < lum.length; j++) lum[j] = Math.min(lum[j] / mean, 1.8);
    regions.set(id, { idx, shade: lum, cover });
  }
  return { base, width: w, height: h, regions };
}

export function PhotoRecolour({
  scene,
  colours,
  painted = [],
  alt,
  className,
}: {
  scene: PhotoScene;
  /** Region name → hex. A region left out keeps the photograph's colour. */
  colours: Record<string, string | undefined>;
  /** Regions repainted in a paint, which hides the grain of what is under it. */
  painted?: string[];
  alt: string;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setPrepared(null);
    prepare(scene)
      .then((p) => live && setPrepared(p))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [scene]);

  const key = JSON.stringify([colours, painted]);
  useEffect(() => {
    const c = canvas.current;
    if (!prepared || !c) return;
    const out = new ImageData(
      new Uint8ClampedArray(prepared.base.data),
      scene.width,
      scene.height,
    );
    const d = out.data;
    const b = prepared.base.data;
    const [er, eg, eb] = scene.exposure;
    for (const [name, region] of Object.entries(scene.regions)) {
      const hex = colours[name];
      const r = region && prepared.regions.get(region.id);
      if (!hex || !r) continue;
      const [tr, tg, tb] = hexLin(hex);
      const R = tr * er,
        G = tg * eg,
        B = tb * eb;
      const { idx, cover } = r;
      const shade = painted.includes(name) ? smoothShade(prepared, r) : r.shade;
      for (let j = 0; j < idx.length; j++) {
        const o = idx[j] * 4;
        const s = shade[j];
        const a = cover[j];
        if (a >= 1) {
          d[o] = srgb(R * s);
          d[o + 1] = srgb(G * s);
          d[o + 2] = srgb(B * s);
        } else {
          d[o] = srgb(TO_LIN[b[o]] * (1 - a) + R * s * a);
          d[o + 1] = srgb(TO_LIN[b[o + 1]] * (1 - a) + G * s * a);
          d[o + 2] = srgb(TO_LIN[b[o + 2]] * (1 - a) + B * s * a);
        }
      }
    }
    c.getContext("2d")!.putImageData(out, 0, 0);
    // `key` stands for `colours`, which is a new object on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared, key, scene]);

  return (
    <div
      className={cx("relative overflow-hidden bg-surface-2", className)}
      style={{ aspectRatio: `${scene.width} / ${scene.height}` }}
    >
      {/* The photograph itself until the repaint is ready, and if it fails. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={scene.photo}
        alt={prepared ? "" : alt}
        aria-hidden={prepared ? true : undefined}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <canvas
        ref={canvas}
        width={scene.width}
        height={scene.height}
        role="img"
        aria-label={alt}
        className={cx(
          "absolute inset-0 h-full w-full transition-opacity duration-300",
          prepared && !failed ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}
