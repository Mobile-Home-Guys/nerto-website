#!/usr/bin/env python3
"""
Render each customizer surface in each finish with a generative image model,
so the designer shows the room's real light on the new finish — sheen,
reflections, shadow — instead of a tint over the photograph.

    GEMINI_API_KEY=… python3 scripts/bake-customizer.py <slug> [--only material[:finish]] [--model ID] [--force]

The page never calls the model. This script renders once, offline, and
writes one layer per surface and finish:

    public/customizer/<slug>/layers/<photo>-<material>-<finish>.webp   the repainted surface, cropped to it
    scripts/customizer/bake/<slug>.json                               where each layer sits, and how it scored

`build-customizer.py` then lists the layers that passed beside the region's
mask in `lib/customizer/regions.generated.ts`, and the page draws a layer
instead of recolouring the photograph whenever one exists for the pick.

Nothing outside the surface comes from the model. Each render is aligned to
the photograph, kept only inside the surface's mask (grown a few pixels, so
the model rather than the mask decides the exact edge of a white cabinet on
a white wall), colour-matched to the finish — the plant's own swatch where
there is one — and given back the photograph's fine detail. A render that
moved the room, missed the surface or came back the wrong colour is
rejected, and that pick keeps the in-browser recolour.

The raw renders are cached in `.cache/bake/` so a re-run costs nothing.
Finishes come from `scripts/customizer-finishes.mts` (the same
`materialsFor` the page uses), so a finish added to `lib/customizer` is
baked on the next run.
"""
import base64, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
BAKE = ROOT / "scripts" / "customizer" / "bake"
CACHE = ROOT / ".cache" / "bake"
API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
MODEL = "gemini-3-pro-image"

# Thin or line-like surfaces stay with the in-browser recolour: a model
# repainting a 6-px fascia gains nothing and risks the whole roofline.
SKIP = {"trim"}

# What each surface is, in words, for the prompt. The mask image says where.
SURFACE = {
    "siding": ("the exterior siding — the home's main wall cladding", "siding"),
    "accent": ("the accent siding — the second-colour section of the exterior wall", "accent siding"),
    "shutters": ("the window shutters", "shutters"),
    "door": ("the front entry door (the door slab only, not its glass, frame or hardware)", "door"),
    "roof": ("the roof shingles", "roof"),
    "skirting": ("the skirting along the base of the home", "skirting"),
    "cabinets": ("the kitchen cabinets — the cabinet doors, drawer fronts and cabinet boxes, upper and lower", "cabinets"),
    "island": ("the kitchen island's cabinet base (not its countertop, legs or stools)", "island base"),
    "counters": ("the countertops (the counter surfaces and their front edges)", "countertops"),
    "vanity": ("the bathroom vanity cabinet", "vanity"),
    "vanitytop": ("the bathroom's laminate countertops — the vanity top and, where there is one, the tub deck around the tub", "countertops"),
    "bathwalls": ("the bathroom wall panels", "walls"),
    "walls": ("the wall panels (the painted walls only)", "walls"),
    "flooring": ("the floor", "floor"),
}

# Finishes whose look is a pattern (stone, wood, carpet): the model draws
# the pattern, so the photograph's own fine detail is not laid back over it.
PATTERNED = {"counters", "vanitytop", "flooring"}

ASPECTS = {"1:1": 1, "4:3": 4 / 3, "3:4": 3 / 4, "3:2": 1.5, "2:3": 2 / 3, "16:9": 16 / 9, "9:16": 9 / 16, "5:4": 1.25, "4:5": 0.8, "21:9": 21 / 9}


def srgb_to_lin(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def lab(rgb01):
    return cv2.cvtColor(rgb01.astype(np.float32).reshape(-1, 1, 3), cv2.COLOR_RGB2Lab).reshape(rgb01.shape)


def from_lab(L):
    return cv2.cvtColor(L.astype(np.float32).reshape(-1, 1, 3), cv2.COLOR_Lab2RGB).reshape(L.shape)


def finishes_json():
    out = subprocess.run(["npx", "-y", "tsx", "scripts/customizer-finishes.mts"], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def frame(mask, w, h):
    """The crop sent to the model: the surface and a margin, widened to an aspect the model renders."""
    ys, xs = np.nonzero(mask > 127)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    if (x1 - x0) * (y1 - y0) > 0.45 * w * h:
        x0, y0, x1, y1 = 0, 0, w, h
    else:
        m = int(0.14 * max(x1 - x0, y1 - y0)) + 24
        x0, y0, x1, y1 = max(0, x0 - m), max(0, y0 - m), min(w, x1 + m), min(h, y1 + m)
    cw, ch = x1 - x0, y1 - y0
    name, r = min(ASPECTS.items(), key=lambda kv: abs(np.log((cw / ch) / kv[1])))
    if cw / ch < r:
        cw = min(w, int(round(ch * r)))
    else:
        ch = min(h, int(round(cw / r)))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    x0 = int(np.clip(round(cx - cw / 2), 0, w - cw))
    y0 = int(np.clip(round(cy - ch / 2), 0, h - ch))
    return x0, y0, x0 + cw, y0 + ch, name


def b64(img, fmt="JPEG"):
    from io import BytesIO

    buf = BytesIO()
    img.save(buf, fmt, **({"quality": 93} if fmt == "JPEG" else {}))
    return base64.b64encode(buf.getvalue()).decode()


# Surfaces marked on the photograph rather than given as a separate mask.
MARKED = {"siding", "accent", "shutters", "door", "roof", "skirting"}


def prompt_for(material, finish, has_swatch, marked=False):
    what, short = SURFACE.get(material, (material, material))
    if marked:
        what = f"the {short} in the magenta-tinted area"
    name = finish["label"] + (f" {finish['product'].lower()}" if finish.get("product") and finish["product"].lower() not in finish["label"].lower() else "")
    if material in {"walls", "bathwalls"}:
        # A wall panel's sample is a close-up: given it, the model blows its
        # weave up to wallpaper scale. The colour, and a texture at room distance, instead.
        look = (
            f"in {name}, the colour {finish['color']}: a factory wall panel with a very fine, subtle texture "
            "that is barely visible at this distance. Keep the wall panels' seams and battens where they are."
        )
    elif (finish.get("product") or "").lower() == "carpet":
        look = (
            f"as wall-to-wall {finish['label']} carpet: replace the floor surface with low-pile carpet matching the "
            "third image (a photograph of the actual carpet sample), at believable real-world scale. "
            "Rugs, furniture and their legs stay exactly as they are, standing on the new carpet."
        )
    elif has_swatch:
        look = (
            f"in {name}. The third image is a photograph of the actual {name} sample: match its colour, "
            f"pattern and grain exactly, at a believable real-world scale for {short}."
        )
    else:
        kind = "painted satin finish" if material in {"cabinets", "island", "vanity", "door", "shutters"} else "finish"
        look = f"in a {finish['label']} {kind}, the colour {finish['color']}."
    return (
        "This is a real photograph of a manufactured home, used to preview a buyer's finish choices. "
        f"Repaint ONLY {what} {look} "
        + ("The second image is the same photograph with the surface to change tinted magenta: repaint exactly the magenta-tinted "
           "area of the first image and nothing else — every other section of siding, the trim, windows, door, roof, sky and ground "
           "stay exactly as photographed. Do not reproduce the magenta tint. "
           if marked else
           "The second image is a mask: the white area is exactly the surface to change; nothing in the black area may change. ") +
        f"Keep the {short}'s shape, edges, panel lines, grooves and seams, and every handle, knob and hinge exactly as photographed. "
        "The new finish must sit in the scene's real light: the same shadows, highlights, reflections and light falloff as the photograph. "
        "Do not add, remove, move or restyle anything, and do not add light, shadows or reflections that are not in the photograph. "
        "Keep the same framing, perspective and sharpness. Photorealistic."
    )


def call(key, model, parts, aspect, tries=7):
    body = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect}},
    }
    if "pro" in model or "3." in model or "2.1" in model:
        body["generationConfig"]["imageConfig"]["imageSize"] = "2K"
    for i in range(tries):
        r = requests.post(API.format(model=model), headers={"x-goog-api-key": key}, json=body, timeout=300)
        if r.status_code == 200:
            d = r.json()
            for c in d.get("candidates", []):
                for p in c.get("content", {}).get("parts", []):
                    data = p.get("inlineData") or p.get("inline_data")
                    if data:
                        return base64.b64decode(data["data"])
            raise RuntimeError(f"no image in response: {json.dumps(d)[:300]}")
        if r.status_code in (429, 500, 502, 503, 504):
            # A new billing account has a spend-rate cap: back off for minutes, not seconds.
            time.sleep((45 if r.status_code == 429 else 8) * (i + 1))
            continue
        raise RuntimeError(f"{r.status_code}: {r.text[:300]}")
    raise RuntimeError("gave up after retries")


def align(ai, orig, valid):
    """The render warped onto the photograph by the parts that should not have changed."""
    a = cv2.GaussianBlur(cv2.cvtColor(ai, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255, (0, 0), 1.2)
    o = cv2.GaussianBlur(cv2.cvtColor(orig, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255, (0, 0), 1.2)
    W = np.eye(3, dtype=np.float32)
    try:
        cc, W = cv2.findTransformECC(o, a, W, cv2.MOTION_HOMOGRAPHY, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), valid.astype(np.uint8), 5)
    except cv2.error:
        cc = 0.0
    # Where little around the surface stays still (a shag rug the model redraws), the
    # fit can wander off; a render already in place is kept in place.
    v = valid.astype(bool)
    if v.sum() > 100:
        a0, o0 = a[v] - a[v].mean(), o[v] - o[v].mean()
        cc0 = float((a0 * o0).sum() / (np.sqrt((a0 * a0).sum() * (o0 * o0).sum()) + 1e-9))
        if cc0 >= cc:
            return ai.copy(), cc0, np.eye(3, dtype=np.float32)
    out = cv2.warpPerspective(ai, W, (orig.shape[1], orig.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    return out, float(cc), W


def process(slug, photo, material, finish, region, src, raw_png, box, other_masks=()):
    """A raw render → the layer the page draws, and how it scored."""
    x0, y0, x1, y1 = box
    full = np.asarray(Image.open(PUBLIC / src.lstrip("/")).convert("RGB"))
    orig = full[y0:y1, x0:x1]
    mask = np.asarray(Image.open(PUBLIC / region["mask"].lstrip("/")).convert("L"))[y0:y1, x0:x1].astype(np.float32) / 255
    ai = np.asarray(Image.open(raw_png).convert("RGB").resize((x1 - x0, y1 - y0), Image.LANCZOS))
    core = mask > 0.5
    grow = cv2.dilate(core.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    valid = ~cv2.dilate(core.astype(np.uint8), np.ones((41, 41), np.uint8)).astype(bool)
    ai, cc, _ = align(ai, orig, valid)

    o01, a01 = orig.astype(np.float32) / 255, ai.astype(np.float32) / 255
    # How well the room held still, away from the surface. (Right at its edge
    # the render is expected to differ: that is where it corrects the mask.)
    ring_err = float(np.abs(a01[valid] - o01[valid]).mean()) if valid.any() else 0.0

    # Colour: the render's own light is kept — forcing the median onto the
    # paint chip flattens it back into a tint. Only a render that strayed from
    # the finish's hue is pulled halfway back, and its lightness only past ±12.
    target = hex_rgb(finish["color"]) if finish.get("color") else None
    A = lab(a01)
    med = np.median(A[core], axis=0)
    de_raw = None
    if target is not None:
        T = lab(target.reshape(1, 1, 3)).reshape(3)
        de_raw = float(np.linalg.norm(med - T))
        dl = T[0] - med[0]
        shift = np.array([np.sign(dl) * max(0.0, abs(dl) - 12), 0.5 * (T[1] - med[1]), 0.5 * (T[2] - med[2])], np.float32)
        A = A + shift
    fixed = np.clip(from_lab(A), 0, 1)

    # Did it repaint the surface at all? (Only meaningful where the finish differs from the photograph.)
    as_built = hex_rgb(region["asBuilt"])
    want = float(np.linalg.norm(lab(as_built.reshape(1, 1, 3)).reshape(3) - (lab(target.reshape(1, 1, 3)).reshape(3) if target is not None else med)))
    dE = np.linalg.norm(cv2.GaussianBlur(lab(a01), (0, 0), 1.2) - cv2.GaussianBlur(lab(o01), (0, 0), 1.2), axis=-1)
    got = float(np.median(dE[core]))
    changed = got / want if want > 6 else 1.0
    # A finish close to what is photographed (white over white) is expected to change little.
    near = want <= 18
    # A finish near the photograph's own colour (sage over green siding) changes less and is still right:
    # a smaller change passes when the render landed close to the finish.
    moved = changed > 0.45 or (changed > 0.3 and de_raw is not None and de_raw < 25)
    ok = cc > 0.80 and ring_err < 0.09 and (moved or near) and (de_raw is None or de_raw < 45)

    # The surface is what the render repainted, near the mask: a white cabinet
    # on a white wall has an edge the model sees and the mask only guesses.
    # Pixels it changed, minus what clearly belongs to another surface (the
    # island it also repainted), kept where they connect to this surface.
    others = np.zeros_like(core)
    for om in other_masks:
        m2 = np.asarray(Image.open(PUBLIC / om.lstrip("/")).convert("L"))[y0:y1, x0:x1] > 127
        others |= cv2.erode(m2.astype(np.uint8), np.ones((13, 13), np.uint8)).astype(bool)
    if not near:
        thr = max(4.0, 0.35 * got)
        hit = (dE > thr).astype(np.uint8)
        hit = cv2.morphologyEx(cv2.morphologyEx(hit, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)).astype(bool)
        reach = cv2.dilate(core.astype(np.uint8), np.ones((81, 81), np.uint8)).astype(bool)
        cand = hit & reach & ~others
        n, lab_, stats, _ = cv2.connectedComponentsWithStats(cand.astype(np.uint8), connectivity=8)
        keep = np.zeros_like(core)
        for i in range(1, n):
            comp = lab_ == i
            inside = int((comp & core).sum())
            if inside >= 0.3 * stats[i, cv2.CC_STAT_AREA] or inside >= 2000:
                keep |= comp
        # Pieces of the same cabinetry the mask never knew about — an open
        # shelf's frame between two cabinets — join when they touch what was kept.
        far = hit & cv2.dilate(core.astype(np.uint8), np.ones((161, 161), np.uint8)).astype(bool) & ~others
        _, lab2 = cv2.connectedComponents(far.astype(np.uint8), connectivity=8)
        for _ in range(3):
            touch = cv2.dilate(keep.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
            grown = keep.copy()
            for i in np.unique(lab2[touch & far]):
                if i:
                    grown |= lab2 == i
            if grown.sum() == keep.sum():
                break
            keep = grown
        # Small holes the threshold left inside the surface (a highlight that stayed light).
        holes = cv2.morphologyEx(keep.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(bool) & core
        keep |= holes
    else:
        keep = core.copy()
    alpha = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 0.8)
    # Crop the layer to the grown surface.
    ys, xs = np.nonzero(alpha > 0.01)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgba = np.dstack([(fixed * 255 + 0.5).astype(np.uint8), (alpha * 255 + 0.5).astype(np.uint8)])[by0:by1, bx0:bx1]
    out_dir = PUBLIC / "customizer" / slug / "layers"
    out_dir.mkdir(parents=True, exist_ok=True)
    name = f"{photo}-{material}-{finish['id']}.webp"
    Image.fromarray(rgba, "RGBA").save(out_dir / name, quality=88, method=6)
    qa = {"want": round(want, 1), "align": round(cc, 3), "still": round(ring_err, 4), "changed": round(changed, 2), "colour": None if de_raw is None else round(de_raw, 1)}
    return {
        "photo": photo,
        "material": material,
        "finish": finish["id"],
        "src": f"/customizer/{slug}/layers/{name}",
        "x": int(x0 + bx0),
        "y": int(y0 + by0),
        "w": int(bx1 - bx0),
        "h": int(by1 - by0),
        "ok": bool(ok),
        "qa": qa,
    }


def main():
    VALUED = {"--model", "--only", "--jobs", "--photo"}
    argv = sys.argv[1:]
    args = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or argv[i - 1] not in VALUED)]
    opt = lambda k, d=None: next((sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == k and i + 1 < len(sys.argv)), d)
    model = opt("--model", MODEL)
    only = opt("--only")
    force = "--force" in sys.argv
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise SystemExit("GEMINI_API_KEY is not set")
    data = finishes_json()
    # --fill: only what has no passed layer yet (from any model) — finish a bake on a
    # second model when the first one's daily quota is spent.
    done = set()
    if "--fill" in sys.argv:
        for slug in args:
            bp = BAKE / f"{slug}.json"
            if bp.exists():
                done |= {(slug, e["photo"], e["material"], e["finish"]) for e in json.loads(bp.read_text())["layers"] if e.get("ok")}
    jobs = []
    for slug in args:
        home = data[slug]
        for photo, p in home["photos"].items():
            for material, region in p["regions"].items():
                if material in SKIP or (opt("--photo") and photo != opt("--photo")):
                    continue
                for f in region["finishes"]:
                    if only and not (only == material or only == f"{material}:{f['id']}"):
                        continue
                    if not f.get("color") and not f.get("swatch"):
                        continue
                    if (slug, photo, material, f["id"]) in done:
                        continue
                    # Carpet goes in living rooms and bedrooms; a kitchen or bath keeps its plank floor.
                    if (f.get("product") or "").lower() == "carpet" and ({"cabinets", "vanity"} & set(p["regions"])):
                        continue
                    jobs.append((slug, photo, p, material, region, f))
    print(f"{len(jobs)} renders on {model}")

    def run(job):
        slug, photo, p, material, region, f = job
        full = Image.open(PUBLIC / p["src"].lstrip("/")).convert("RGB")
        mask = np.asarray(Image.open(PUBLIC / region["mask"].lstrip("/")).convert("L"))
        if material in MARKED:
            # An exterior goes whole: a wide strip of siding crops to 21:9, which the model renders as a collage.
            x0, y0, x1, y1 = 0, 0, full.width, full.height
            aspect = min(ASPECTS, key=lambda k: abs(np.log((full.width / full.height) / ASPECTS[k])))
        else:
            x0, y0, x1, y1, aspect = frame(mask, full.width, full.height)
        raw = CACHE / model / slug / f"{photo}-{material}-{f['id']}.png"
        if force or not raw.exists():
            crop = full.crop((x0, y0, x1, y1))
            if material in MARKED:
                # On an exterior the model reads "siding" and "accent" by meaning, not by a
                # separate mask: it repaints whichever section it thinks is the accent. The
                # surface is marked on the photograph itself instead, which it follows.
                m = (mask[y0:y1, x0:x1].astype(np.float32) / 255)[..., None]
                mark = (np.asarray(crop).astype(np.float32) * (1 - 0.55 * m) + np.array([255, 0, 200], np.float32) * 0.55 * m).astype(np.uint8)
                second = {"inlineData": {"mimeType": "image/jpeg", "data": b64(Image.fromarray(mark))}}
            else:
                second = {"inlineData": {"mimeType": "image/png", "data": b64(Image.fromarray(mask[y0:y1, x0:x1]), "PNG")}}
            parts = [{"inlineData": {"mimeType": "image/jpeg", "data": b64(crop)}}, second]
            sw = PUBLIC / f["swatch"].lstrip("/") if f.get("swatch") and material not in {"walls", "bathwalls"} else None
            if sw and sw.exists():
                parts.append({"inlineData": {"mimeType": "image/jpeg", "data": b64(Image.open(sw).convert("RGB"))}})
            parts.append({"text": prompt_for(material, f, bool(sw and sw.exists()), material in MARKED)})
            png = call(key, model, parts, aspect)
            raw.parent.mkdir(parents=True, exist_ok=True)
            raw.write_bytes(png)
        # Wall outlines are rough (a plane traced round everything on it), so a
        # wall never takes pixels from the render of something mounted on it.
        others = [r["mask"] for m2, r in p["regions"].items() if m2 != material and m2 not in {"walls", "bathwalls"}]
        entry = process(slug, photo, material, f, region, p["src"], raw, (x0, y0, x1, y1), others)
        entry["model"] = model
        print(f"  {slug}/{photo} {material}:{f['id']}  {'ok ' if entry['ok'] else 'REJ'} {entry['qa']}", flush=True)
        return slug, entry

    results = {}
    with ThreadPoolExecutor(int(opt("--jobs", "4"))) as ex:
        for slug, entry in ex.map(lambda j: _safe(run, j), jobs):
            if entry:
                results.setdefault(slug, []).append(entry)
    BAKE.mkdir(parents=True, exist_ok=True)
    for slug, entries in results.items():
        path = BAKE / f"{slug}.json"
        old = json.loads(path.read_text()) if path.exists() else {"layers": []}
        keyed = {(e["photo"], e["material"], e["finish"]): e for e in old["layers"]}
        for e in entries:
            keyed[(e["photo"], e["material"], e["finish"])] = e
        path.write_text(json.dumps({"slug": slug, "layers": sorted(keyed.values(), key=lambda e: (e["photo"], e["material"], e["finish"]))}, indent=1))
        print(f"wrote {path.relative_to(ROOT)}: {sum(e['ok'] for e in keyed.values())}/{len(keyed)} layers passed")


def _safe(fn, job):
    try:
        return fn(job)
    except Exception as e:  # one failed render never stops the bake
        print(f"  ! {job[0]}/{job[1]} {job[3]}:{job[5]['id']}: {e}", flush=True)
        return job[0], None


if __name__ == "__main__":
    main()
