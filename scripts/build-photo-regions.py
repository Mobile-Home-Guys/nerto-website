#!/usr/bin/env python3
"""
Builds the region maps the home designer recolours Pine Grove's own photos with.

    python3 scripts/build-photo-regions.py            # every spec
    python3 scripts/build-photo-regions.py g-3557     # one, plus a check image

Needs Python 3 with numpy, opencv-python-headless and Pillow.

Each photo has a hand-written spec, `scripts/photo-regions/<slug>-<scene>.json`,
in the photo's own pixels (1600 x 1200):

  house    polygons around the siding — the wall faces, gable included
  roof     polygons around the shingles; sky inside them is dropped by colour
  door     the entry door's slab; `doorHoles` cut out its glass
  shutters rectangles, one per shutter; or `shutterSeed`, one shutter's
           rectangle, and the rest are found by colour and shape
  white    a few strips of white trim or window casing on the wall's own
           plane: the calibration target (see below)
  exclude  anything inside `house` that is not siding and is not caught by
           colour — a porch post, a meter, a sign
  strict   areas, such as behind a railing, where siding is told apart by
           colour alone with the tighter `tol.strict`
  force    siding whatever its colour, such as the course in the soffit's
           shadow


Siding is every pixel inside `house` close in colour to the siding, after a
tall, thin closing that puts back each course's bright lap edge and leaves
windows (wide) and railings (tall) out.

CALIBRATION. A photo's siding is not the siding's colour: the sky and the
camera have had their say. Pine Grove's trim is white vinyl, measured
#fffef9, and it sits on the same wall in the same light. The ratio between
that white as photographed and as measured is the photo's exposure, per
channel, in linear light. A chosen colour is drawn as (measured colour x
exposure), shaded pixel by pixel by the photo's own light. Pick the siding
the house was built in and the photo comes back almost unchanged — which is
the check this script prints.

Writes `public/photos/design/<slug>-<scene>.png` (R = region id, G = edge
coverage) and `lib/customiser/photo-regions.generated.ts`.
"""
import json, os, sys, glob
import numpy as np
import cv2
from PIL import Image, ImageDraw

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPECS = os.path.join(REPO, "scripts", "photo-regions")
OUT_IMG = os.path.join(REPO, "public", "photos", "design")
OUT_TS = os.path.join(REPO, "lib", "customiser", "photo-regions.generated.ts")
CHECK = os.path.join(REPO, ".review", "photo-regions")

IDS = {"siding": 1, "shutters": 2, "door": 3, "roof": 4,
       "cabinets": 11, "countertop": 12, "backsplash": 13, "floor": 14, "walls": 15}
TRIM_WHITE = "fffef9"


def lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def hexlin(h):
    return lin(np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255)


def polys(shape, ps):
    m = Image.new("L", (shape[1], shape[0]), 0)
    d = ImageDraw.Draw(m)
    for p in ps or []:
        d.polygon([tuple(q) for q in p], fill=255)
    return np.array(m) > 0


def near(lab, region, seed, dab, dlo, dhi, within=None):
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    ref = np.median(lab[seed & (region if within is None else within)], 0)
    return region & (np.hypot(A - ref[1], B - ref[2]) < dab) & (L > ref[0] - dlo) & (L < ref[0] + dhi)


def build(path):
    spec = json.load(open(path))
    name = os.path.basename(path)[:-5]
    photo = os.path.join(REPO, "public", spec["photo"].lstrip("/"))
    bgr = cv2.imread(photo)
    H, W = bgr.shape[:2]
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    lab[..., 0] *= 100 / 255
    lab[..., 1:] -= 128
    rgb = lin(bgr[..., ::-1].astype(np.float32) / 255)

    taken = np.zeros((H, W), bool)
    regions = {}
    tol = spec.get("tol", {})

    if "shutterSeed" in spec:
        # Shutters found by colour: every tall, solid shape in the wall that
        # matches the one shutter outlined in `shutterSeed`, filled to its
        # bounding box. A listed `shutters` rectangle is added to them.
        t = {"dab": 12, "dlo": 30, "dhi": 20, **tol.get("shutters", {})}
        area = polys((H, W), spec["house"]) & ~polys((H, W), spec.get("exclude"))
        m = near(lab, area, polys((H, W), spec["shutterSeed"]), **t, within=area)
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 5), np.uint8))
        n, lbl, stats, _ = cv2.connectedComponentsWithStats(m)
        found = np.zeros((H, W), bool)
        minh = spec.get("shutterMinHeight", 60)
        for i in range(1, n):
            x, y, w, h, a = stats[i]
            if h >= minh and h >= 2.2 * w and a >= 0.6 * w * h:
                found[y:y + h, x:x + w] = True
        # A shutter's shaded edge is darker than its face: take it in.
        found = cv2.dilate(found.astype(np.uint8), np.ones((1, spec.get("shutterGrow", 3)), np.uint8)) > 0
        found &= area
        if "strict" in spec:
            # A railing in front of a shutter is not the shutter.
            found &= ~(polys((H, W), spec["strict"]) & ~(m > 0))
        regions["shutters"] = found
        taken |= found

    for key in ("shutters", "door"):
        if key not in spec:
            continue
        area = polys((H, W), spec[key]) & ~polys((H, W), spec.get(key + "Holes"))
        t = tol.get(key, {})
        if t:
            area = near(lab, area, area, t.get("dab", 12), t.get("dlo", 30), t.get("dhi", 20))
        regions[key] = regions.get(key, np.zeros((H, W), bool)) | area
        taken |= area

    if "house" in spec:
        house = polys((H, W), spec["house"]) & ~taken & ~polys((H, W), spec.get("exclude"))
        seed = polys((H, W), spec.get("sidingSeed")) if spec.get("sidingSeed") else house
        t = {"dab": 7, "dlo": 35, "dhi": 9, **tol.get("siding", {})}
        m = near(lab, house, seed, **t)
        close = spec.get("close", 9)
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((close, 1), np.uint8)) > 0
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
        m &= house
        if "strict" in spec:
            # Behind railings and beside white posts: colour alone, tightly,
            # and no closing, so a baluster is never painted as siding.
            strict = polys((H, W), spec["strict"])
            ts = {**t, **tol.get("strict", {})}
            fine = near(lab, house & strict, seed, **ts, within=house)
            # A lap's lit edge is a line a pixel or two tall between two
            # courses; a rail is taller and a baluster is vertical, so a
            # short vertical closing puts back the one and not the others.
            fine = cv2.morphologyEx(fine.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 1), np.uint8)) > 0
            m = (m & ~strict) | (fine & house & strict)
        if "force" in spec:
            m |= house & polys((H, W), spec["force"])
        regions["siding"] = m
        taken |= m

    if "roof" in spec:
        area = polys((H, W), spec["roof"]) & ~taken
        seed = polys((H, W), spec.get("roofSeed")) if spec.get("roofSeed") else area
        t = {"dab": 10, "dlo": 25, "dhi": 15, **tol.get("roof", {})}
        m = near(lab, area, seed, **t)
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
        regions["roof"] = m & area
        taken |= regions["roof"]

    for key in ("cabinets", "countertop", "backsplash", "floor", "walls"):
        if key in spec:
            area = polys((H, W), spec[key]) & ~taken & ~polys((H, W), spec.get(key + "Holes"))
            t = tol.get(key)
            if t:
                seed = polys((H, W), spec.get(key + "Seed")) if spec.get(key + "Seed") else area
                poly = area
                area = near(lab, area, seed, t.get("dab", 10), t.get("dlo", 30), t.get("dhi", 20))
                k = t.get("close", 0)
                if k:
                    # Puts back the knobs, the hinges and the grain's darkest
                    # streaks: they take the new colour at their own shade.
                    area = cv2.morphologyEx(area.astype(np.uint8), cv2.MORPH_CLOSE,
                                            cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
                    area &= poly
            regions[key] = area
            taken |= area

    white = polys((H, W), spec["white"])
    exposure = np.median(rgb[white], 0) / hexlin(spec.get("whiteHex", TRIM_WHITE))

    idmap = np.zeros((H, W), np.uint8)
    for k, m in regions.items():
        idmap[m] = IDS[k]
    # Edge coverage: a 1px feather so a recoloured edge does not stair-step.
    any_ = (idmap > 0).astype(np.float32)
    cover = cv2.GaussianBlur(any_, (3, 3), 0)
    cover = np.where(idmap > 0, np.maximum(cover, 0.5), 0)
    os.makedirs(OUT_IMG, exist_ok=True)
    out = np.dstack([idmap, (cover * 255).astype(np.uint8), np.zeros_like(idmap)])
    Image.fromarray(out, "RGB").save(os.path.join(OUT_IMG, f"{name}.png"), optimize=True)

    meta = {"photo": spec["photo"], "width": W, "height": H, "map": f"/photos/design/{name}.png",
            "exposure": [round(float(x), 5) for x in exposure], "regions": {}}
    for k, m in regions.items():
        meta["regions"][k] = {"id": IDS[k], "mean": round(float(rgb[m].mean()), 5), "pixels": int(m.sum())}
    if spec.get("note"):
        meta["note"] = spec["note"]
    if spec.get("asBuilt"):
        meta["asBuilt"] = spec["asBuilt"]

    # The check: draw the photo in its as-built colours and measure the difference.
    os.makedirs(CHECK, exist_ok=True)
    vis = bgr.copy()
    cols = {1: (0, 200, 0), 2: (0, 0, 255), 3: (255, 0, 255), 4: (255, 0, 0), 11: (0, 200, 0), 12: (255, 0, 0),
            13: (0, 200, 255), 14: (255, 0, 255), 15: (0, 0, 255)}
    for i, c in cols.items():
        sel = idmap == i
        vis[sel] = (0.55 * vis[sel] + 0.45 * np.array(c)).astype(np.uint8)
    cv2.imwrite(os.path.join(CHECK, f"{name}.png"), vis)
    return name, meta


if __name__ == "__main__":
    want = set(sys.argv[1:])
    files = sorted(glob.glob(os.path.join(SPECS, "*.json")))
    metas = {}
    for f in files:
        n = os.path.basename(f)[:-5]
        if want and not any(n.startswith(w) for w in want):
            continue
        name, meta = build(f)
        metas[name] = meta
        print(name, {k: v["pixels"] for k, v in meta["regions"].items()}, "exposure", meta["exposure"])
    if want:
        sys.exit(0)
    lines = ["/* GENERATED by scripts/build-photo-regions.py — do not edit by hand. */", "",
             "export type PhotoRegion = { id: number; mean: number; pixels: number };", "",
             "export type PhotoScene = {",
             "  photo: string;",
             "  width: number;",
             "  height: number;",
             "  /** Region map: R = region id, G = edge coverage. */",
             "  map: string;",
             "  /** The photo's white trim as photographed over as measured, per channel, linear light. */",
             "  exposure: [number, number, number];",
             "  regions: Partial<Record<string, PhotoRegion>>;",
             "  /** The colours the house was photographed in, where known. */",
             "  asBuilt?: Record<string, string>;",
             "  note?: string;",
             "};", "",
             "export const photoScenes: Record<string, PhotoScene> = {"]
    for name in sorted(metas):
        lines.append(f'  "{name}": {json.dumps(metas[name], separators=(", ", ": "))},')
    lines.append("};")
    open(OUT_TS, "w").write("\n".join(lines) + "\n")
    print(f"wrote {len(metas)} scenes")
