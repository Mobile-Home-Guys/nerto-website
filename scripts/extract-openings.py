#!/usr/bin/env python3
"""
Reads the windows and doors off Pine Grove's floor-plan drawings and writes
`lib/customiser/openings.generated.ts`, which the home designer's elevations
are drawn from.

    OMP_THREAD_LIMIT=1 python3 scripts/extract-openings.py

Needs Python 3 with `opencv-python-headless` and `numpy`, and the `tesseract`
binary (apt: tesseract-ocr). OMP_THREAD_LIMIT=1 matters: tesseract otherwise
starts a thread per core in each of the four worker processes. A full run over
Pine Grove's ~270 drawings takes ten to fifteen minutes.

What it does, per drawing (`public/photos/plans/<slug>.webp`):

  1. Finds the four outer walls — the thick dark bands — and the pixels per
     foot from the listing's length.
  2. Walks each wall. A break in the band is an opening. Two or more
     continuous lines across it (frame and glass) make a window; none or one
     (a threshold) makes a door. Breaks over 9 ft are an inset or porch.
  3. Reads the little "30x60" size labels beside each window with tesseract.
     A width is snapped to Pine Grove's standard widths; a height is kept
     only if the label's width agrees with the measured opening and the height
     is a standard one. Most labels are too small to read; those windows get
     `h: null` and are drawn 60 in. tall, and the page counts them.
  4. Drops windows the drawing marks OPT. — not part of the standard house.
  5. Picks the front: the long wall whose door is nearest the living room.

And only a plan that passes EVERY check is written out. A plan is left out —
its walls drawn plain, with a note pointing at the floor plan — when the
drawing's two axes disagree on the scale by more than 3% (a porch drawn into
the length, usually), the outline breaks for an inset porch or jog, its two
sections differ in length, no entry door can be told, a door is not the 3'0"
door, a window run fits no standard width, or fewer than three windows were
found. A missing window is worse than a plain wall.

Pine Grove's "16-foot" single sections are nominal: their drawings print the
floor at 15'3 7/8" to 15'6 3/4", and measure 15.3-15.45 ft against the
printed length on every one read. For those the width is taken from the
drawing and the scale check is waived.
"""
import json, re, subprocess, sys, os, tempfile
from collections import Counter
from multiprocessing import Pool
import math
import numpy as np
import cv2

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(REPO, "public")
CATALOGUE = os.path.join(REPO, "lib", "catalogue.generated.ts")
TARGET = os.path.join(REPO, "lib", "customiser", "openings.generated.ts")
TESS_ENV = {**os.environ, "OMP_THREAD_LIMIT": "1"}


def pine_grove_plans():
    """Pine Grove single and double sections with a drawing, from the catalogue."""
    text = open(CATALOGUE, encoding="utf-8").read()
    out = []
    for block in re.split(r"\n  \{\n", text)[1:]:
        f = dict(re.findall(r'^    (\w+): "((?:[^"\\]|\\.)*)",$', block, re.M))
        if f.get("builder") != "Pine Grove Homes" or f.get("sections") not in ("single", "double"):
            continue
        if not f.get("dimensions") or not f.get("planImage"):
            continue
        out.append({"slug": f["slug"], "sections": f["sections"],
                    "dimensions": f["dimensions"].replace('\\"', '"'), "planImage": f["planImage"]})
    return out


def ocr(img, psm=7, wl="0123456789xX"):
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
        cv2.imwrite(f.name, img)
        args = ["tesseract", f.name, "-", "--psm", str(psm)]
        if wl:
            args += ["-c", f"tessedit_char_whitelist={wl}"]
        r = subprocess.run(args, capture_output=True, text=True, env=TESS_ENV)
    os.unlink(f.name)
    return r.stdout.strip()


def parse_ft(s):
    """`26'8"` -> 26.667, `28'` -> 28."""
    m = re.match(r"\s*(\d+)'\s*(?:(\d+)\")?", s)
    return int(m.group(1)) + (int(m.group(2)) / 12 if m.group(2) else 0)


def parse_dims(d):
    w, l = [p.strip() for p in d.split("×")]
    lens = [parse_ft(x if "'" in x else x + "'") for x in l.split("/")]
    return parse_ft(w), lens


def bands(profile, thresh):
    """Runs of indices where profile > thresh, as (start, end) inclusive."""
    on = profile > thresh
    runs, s = [], None
    for i, v in enumerate(on):
        if v and s is None:
            s = i
        if not v and s is not None:
            runs.append((s, i - 1)); s = None
    if s is not None:
        runs.append((s, len(on) - 1))
    return runs


def read_text(c, vertical):
    rots = [cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_90_COUNTERCLOCKWISE] if vertical else [None]
    raw = ""
    for rot in rots:
        cc0 = c if rot is None else cv2.rotate(c, rot)
        for scale in (5, 8):
            cc = cv2.resize(cc0, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            for binar in (False, True):
                x = cc
                if binar:
                    _, x = cv2.threshold(cc, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
                x = cv2.copyMakeBorder(x, 24, 24, 24, 24, cv2.BORDER_CONSTANT, value=255)
                for psm in (7, 8):
                    t = ocr(x, psm=psm)
                    m = re.fullmatch(r"\s*(\d{2})\s*[xX]\s*(\d{2})\s*", t)
                    if m:
                        return (int(m.group(1)), int(m.group(2))), t
                    raw = raw or t
    return None, raw


def label_for(gray, box, vertical):
    """Find the little boxed size labels outside the wall and read each one."""
    x0, y0, x1, y1 = [int(v) for v in box]
    h, w = gray.shape
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
    if x1 - x0 < 5 or y1 - y0 < 5:
        return None, ""
    crop = gray[y0:y1, x0:x1]
    ink = (crop < 200).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(ink, 8)
    found, raws = [], []
    for i in range(1, n):
        bx, by, bw, bh, area = stats[i]
        long_, short = (bh, bw) if vertical else (bw, bh)
        # a label box: a thin rectangular frame, wider than tall along the wall
        if not (18 <= long_ <= 140 and 7 <= short <= 40 and long_ > short * 1.6):
            continue
        if area > 0.75 * bw * bh:
            continue  # solid, not a frame
        inner = crop[by + 2:by + bh - 2, bx + 2:bx + bw - 2]
        if inner.size == 0:
            continue
        size, raw = read_text(inner, vertical)
        raws.append(raw)
        if size:
            found.append(((by if vertical else bx), size))
    if found:
        found.sort()
        return [s for _, s in found], "|".join(raws)
    # fall back to reading the whole strip outside the wall
    for scale in (4, 7):
        for rot in ([cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_90_COUNTERCLOCKWISE] if vertical else [None]):
            c = crop if rot is None else cv2.rotate(crop, rot)
            c = cv2.resize(c, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            for binar in (False, True):
                cc = c
                if binar:
                    _, cc = cv2.threshold(c, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
                cc = cv2.copyMakeBorder(cc, 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)
                t = ocr(cc, psm=6)
                ms = re.findall(r"(\d{2})\s*[xX]\s*(\d{2})", t)
                if ms:
                    return [(int(a), int(b)) for a, b in ms], t
    return None, "|".join(raws)


def rooms(gray):
    """Word boxes for the room names that say where the front door is."""
    big = cv2.resize(gray, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
        cv2.imwrite(f.name, big)
        r = subprocess.run(["tesseract", f.name, "-", "--psm", "11", "tsv"], capture_output=True, text=True, env=TESS_ENV)
    os.unlink(f.name)
    out = []
    for line in r.stdout.splitlines()[1:]:
        p = line.split("\t")
        if len(p) < 12 or not p[11].strip():
            continue
        word = p[11].strip().upper()
        if any(k in word for k in ("LIVING", "FAMILY", "GREAT", "FOYER", "ENTRY", "DEN", "KITCHEN", "DINING", "UTILITY", "LAUNDRY", "MUD")):
            x, y, ww, hh = [int(v) / 2 for v in p[6:10]]
            out.append({"word": word, "x": x + ww / 2, "y": y + hh / 2})
    return out


def has_opt(gray, box, vertical):
    x0, y0, x1, y1 = [int(v) for v in box]
    h, w = gray.shape
    crop = gray[max(0, y0):min(h, y1), max(0, x0):min(w, x1)]
    if crop.size == 0:
        return False
    rots = [cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_90_COUNTERCLOCKWISE] if vertical else [None]
    for rot in rots:
        c = crop if rot is None else cv2.rotate(crop, rot)
        c = cv2.resize(c, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
        c = cv2.copyMakeBorder(c, 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)
        if "OPT" in ocr(c, psm=6, wl=None).upper():
            return True
    return False


def extract(plan):
    path = ROOT + plan["planImage"]
    gray = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    H, W = gray.shape
    dark = (gray < 110).astype(np.uint8)
    ink = (gray < 215).astype(np.uint8)
    thick = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))

    rows = thick.sum(1)
    cols = thick.sum(0)
    hb = bands(rows, W * 0.12)
    vb = bands(cols, H * 0.08)
    if len(hb) < 2 or len(vb) < 2:
        return {"error": "no outline"}
    top, bot = hb[0], hb[-1]
    left, right = vb[0], vb[-1]
    x0, x1 = left[0], right[1]
    y0, y1 = top[0], bot[1]

    widthFt, lens = parse_dims(plan["dimensions"])
    lengthFt = max(lens)
    ppf_x = (x1 - x0) / lengthFt
    ppf_y = (y1 - y0) / widthFt
    ppf = ppf_x
    res = {"slug": plan["slug"], "ppf_x": round(ppf_x, 2), "ppf_y": round(ppf_y, 2),
           "box": [int(x0), int(y0), int(x1), int(y1)], "walls": {}}

    walls = {
        "top": (top, False), "bottom": (bot, False),
        "left": (left, True), "right": (right, True),
    }
    for name, ((b0, b1), vertical) in walls.items():
        if vertical:
            band = thick[y0:y1 + 1, b0:b1 + 1]
            solid = band.mean(1) > 0.5
            dband = ink[y0:y1 + 1, b0 + 2:b1 - 1].mean(1)
            origin = y0
        else:
            band = thick[b0:b1 + 1, x0:x1 + 1]
            solid = band.mean(0) > 0.5
            dband = ink[b0 + 2:b1 - 1, x0:x1 + 1].mean(0)
            origin = x0
        n = len(solid)
        openings, s = [], None
        for i in range(n):
            if not solid[i] and s is None:
                s = i
            if solid[i] and s is not None:
                openings.append((s, i - 1)); s = None
        if s is not None:
            openings.append((s, n - 1))
        found = []
        thickness = b1 - b0 + 1
        for (a, b) in openings:
            L = (b - a + 1) / ppf
            if a < thickness or b > n - 1 - thickness:
                # corner, part of the perpendicular wall
                if L < 1.0:
                    continue
            if L < 1.2:
                continue
            frac = float(dband[a:b + 1].mean())
            # Count continuous lines running the length of the opening: a
            # window's frame and glass draw two or more, a door draws none or
            # one (its threshold) -- the leaf and swing only cross it.
            if vertical:
                seg = ink[y0 + a:y0 + b + 1, b0:b1 + 1]
                cover = seg.mean(0)
            else:
                seg = ink[b0:b1 + 1, x0 + a:x0 + b + 1]
                cover = seg.mean(1)
            lines = len(bands(cover, 0.85))
            kind = "window" if lines >= 2 else "door"
            if L > 9:
                kind = "gap"
            item = {"start": round(a / ppf, 2), "end": round((b + 1) / ppf, 2),
                    "len": round(L, 2), "kind": kind, "fill": round(frac, 2), "lines": lines}
            # label box, outside the wall
            pad = 0.6 * ppf
            reach = 3.0 * ppf
            A, B = origin + a, origin + b
            if name == "top":
                box = (A - pad, b0 - reach, B + pad, b0 - 1)
            elif name == "bottom":
                box = (A - pad, b1 + 1, B + pad, b1 + reach)
            elif name == "left":
                box = (b0 - reach, A - pad, b0 - 1, B + pad)
            else:
                box = (b1 + 1, A - pad, b1 + reach, B + pad)
            if kind == "window":
                size, raw = label_for(gray, box, vertical)
                item["labels"] = [list(x) for x in size] if size else []
                item["raw"] = raw
                ext = 1.1 * ppf
                if name == "top":
                    obox = (box[0], box[1] - ext, box[2], box[3])
                elif name == "bottom":
                    obox = (box[0], box[1], box[2], box[3] + ext)
                elif name == "left":
                    obox = (box[0] - ext, box[1], box[2], box[3])
                else:
                    obox = (box[0], box[1], box[2] + ext, box[3])
                item["optional"] = has_opt(gray, obox, vertical)
            item["px"] = [int(A), int(B)]
            found.append(item)
        res["walls"][name] = {"band": [int(b0), int(b1)], "openings": found}

    res["rooms"] = rooms(gray)
    return res


STD_W = [14, 24, 30, 36, 40, 46, 48, 60, 72]  # window widths Pine Grove labels use
STD_H = {12, 14, 15, 20, 24, 30, 36, 40, 48, 54, 60, 72}
MULLION = 4.0  # inches between mulled units, measured on NETR G-3163


def snap_width(inches):
    w = min(STD_W, key=lambda s: abs(s - inches))
    return w if abs(w - inches) <= 2.5 else None


def solve_units(run_in, labels):
    """Split a run of wall into k mulled windows of one standard width."""
    label_ws = [l[0] for l in labels]
    best = None
    for k in range(1, 5):
        each = (run_in - (k - 1) * MULLION) / k
        w = snap_width(each)
        if w is None:
            continue
        err = abs(w - each)
        score = err - (3 if label_ws.count(w) == k else 0) - (1 if w in label_ws else 0)
        if best is None or score < best[0]:
            best = (score, k, w)
    if best is None:
        return None
    _, k, w = best
    heights = sorted({l[1] for l in labels if l[0] == w and l[1] in STD_H})
    h = heights[0] if len(heights) == 1 else None
    return k, w, h




def validate(raw, plans):
    """Decide, per plan, what can be drawn as fact."""
    report = Counter()
    final = {}
    for r in raw:
        slug = r["slug"]
        p = plans[slug]
        issues = []
        if "error" in r:
            report["error"] += 1
            final[slug] = {"ok": False, "issues": [r["error"]]}
            continue
        ppx, ppy = r["ppf_x"], r["ppf_y"]
        # Pine Grove's "16-foot" singles are nominal: the drawings print the floor
        # at 15'3 7/8"-15'6 3/4" and measure 15.3-15.45 ft against the printed
        # 66'-0" length on every one read. Their width is taken from the drawing.
        nominal16 = p.get("sections") == "single" and (p.get("dimensions") or "").startswith("16'") \
            and 15.2 <= ppy * 16 / ppx <= 15.6
        if abs(ppx - ppy) / ppx > 0.03 and not nominal16:
            issues.append(f"scale x {ppx} vs y {ppy}")
        if "/" in (p.get("dimensions") or ""):
            issues.append("sections of different lengths")
        walls = {}
        for name, wd in r["walls"].items():
            items = []
            for o in wd["openings"]:
                if o["kind"] == "gap":
                    issues.append(f"{name}: {o['len']}ft break in outline")
                    continue
                if o["kind"] == "door":
                    dw = round(o["len"] * 12)
                    if not 33 <= dw <= 40:
                        issues.append(f"{name}: a {dw}in door is not the 3'0\" door")
                        continue
                    dw = 36  # the 3'0" Plastpro door, per /doors-ext
                    items.append({"type": "door", "at": round(o["start"] + (o["len"] * 12 - dw) / 24, 2), "w": dw, "h": 80})
                    continue
                if o.get("optional"):
                    continue  # marked OPT. on the drawing: not part of the standard house
                run_in = o["len"] * 12
                sol = solve_units(run_in, o.get("labels") or [])
                if sol is None:
                    issues.append(f"{name}: window run {run_in:.0f}in fits no standard width")
                    continue
                k, w, h = sol
                # place k units across the run, centred
                total = k * w + (k - 1) * MULLION
                x = o["start"] * 12 + (run_in - total) / 2
                for i in range(k):
                    items.append({"type": "window", "at": round((x + i * (w + MULLION)) / 12, 2),
                                  "w": w, "h": h, "optional": bool(o.get("optional"))})
            walls[name] = items
        # which long wall faces the street: the one whose door is nearest the living room
        living = [w for w in r.get("rooms", []) if any(k in w["word"] for k in ("LIVING", "FAMILY", "GREAT"))]
        x0, y0, x1, y1 = r["box"]
        ppf = ppx
        front = None
        cands = []
        for name, ywall in (("top", y0), ("bottom", y1)):
            for it in walls.get(name, []):
                if it["type"] == "door":
                    dx = x0 + (it["at"] + it["w"] / 24) * ppf
                    for lw in living:
                        cands.append((math.hypot(dx - lw["x"], ywall - lw["y"]), name, id(it)))
        entry_id = None
        if cands:
            _, front, entry_id = min(cands)
        else:
            doors = [n for n in ("top", "bottom") if any(i["type"] == "door" for i in walls.get(n, []))]
            if len(doors) == 1:
                front = doors[0]
                fd = [i for i in walls[front] if i["type"] == "door"]
                if len(fd) == 1:
                    entry_id = id(fd[0])
        if front is None:
            issues.append("no entry door found on a long wall")
        nwin = sum(1 for ws in walls.values() for i in ws if i["type"] == "window")
        if nwin < 3:
            issues.append(f"only {nwin} windows found")
        known = sum(1 for ws in walls.values() for i in ws if i["type"] == "window" and i["h"])
        for ws in walls.values():
            for it in ws:
                if it["type"] == "door":
                    it["entry"] = id(it) == entry_id
        if front and entry_id is None:
            issues.append("entry door ambiguous")
        # wall lengths as drawn, in feet
        Lx = round((x1 - x0) / ppf, 2)
        Ly = round((y1 - y0) / ppf, 2)

        def mirror(items, L):
            return sorted(({**i, "at": round(L - i["at"] - i["w"] / 12, 2)} for i in items), key=lambda i: i["at"])

        def plain(items):
            return sorted(items, key=lambda i: i["at"])

        if front == "top":
            elev = {"front": mirror(walls.get("top", []), Lx), "rear": plain(walls.get("bottom", [])),
                    "left": mirror(walls.get("right", []), Ly), "right": plain(walls.get("left", []))}
        else:
            elev = {"front": plain(walls.get("bottom", [])), "rear": mirror(walls.get("top", []), Lx),
                    "left": plain(walls.get("left", [])), "right": mirror(walls.get("right", []), Ly)}
        final[slug] = {"elev": elev, "length": Lx, "width": Ly, "ok": not issues, "issues": issues, "front": front, "walls": walls,
                       "windows": nwin, "heightsKnown": known}
        report["ok" if not issues else "flagged"] += 1

    return final, report


def run(p):
    try:
        return {**extract(p), "slug": p["slug"]}
    except Exception as e:  # one bad drawing must not stop the rest
        return {"slug": p["slug"], "error": repr(e)}


def ts(final):
    lines = [
        "/* GENERATED by scripts/extract-openings.py — do not edit by hand. */",
        "",
        "export type Opening = {",
        '  type: "window" | "door";',
        "  /** Feet from the left of the elevation, as seen from outside. */",
        "  at: number;",
        "  /** Inches. */",
        "  w: number;",
        "  /** Inches; null where the drawing's size label could not be read. */",
        "  h: number | null;",
        "  /** The door nearest the living room on the front wall. */",
        "  entry?: boolean;",
        "};",
        "",
        "export type PlanOpenings = {",
        "  /** Wall lengths as drawn, in feet. */",
        "  length: number;",
        "  width: number;",
        '  elev: Record<"front" | "rear" | "left" | "right", Opening[]>;',
        "};",
        "",
        "export const openings: Record<string, PlanOpenings> = {",
    ]
    for slug in sorted(final):
        v = final[slug]
        if not v["ok"]:
            continue
        elev = {}
        for side in ("front", "rear", "left", "right"):
            elev[side] = []
            for o in v["elev"][side]:
                item = {"type": o["type"], "at": o["at"], "w": o["w"], "h": o["h"] if o["type"] == "window" else 80}
                if o["type"] == "door" and o.get("entry"):
                    item["entry"] = True
                elev[side].append(item)
        body = json.dumps({"length": v["length"], "width": v["width"], "elev": elev}, separators=(", ", ": "))
        lines.append(f'  "{slug}": {body},')
    lines.append("};")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    plans = pine_grove_plans()
    want = set(sys.argv[1:])
    todo = [p for p in plans if not want or p["slug"] in want]
    with Pool(4) as pool:
        raw = pool.map(run, todo)
    final, report = validate(raw, {p["slug"]: p for p in plans})
    for slug, v in sorted(final.items()):
        if not v["ok"]:
            print(f"  left out {slug}: {'; '.join(v['issues'][:3])}")
    print(dict(report))
    if want:
        print(json.dumps({s: final[s] for s in want if s in final}, indent=1))
    else:
        open(TARGET, "w", encoding="utf-8").write(ts(final))
        ok = [v for v in final.values() if v["ok"]]
        print(f"wrote {len(ok)} plans, {sum(v['windows'] for v in ok)} windows, "
              f"{sum(v['heightsKnown'] for v in ok)} heights read, to {os.path.relpath(TARGET, REPO)}")
