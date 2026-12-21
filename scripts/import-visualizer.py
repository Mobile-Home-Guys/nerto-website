#!/usr/bin/env python3
"""
Copies Pine Grove's Interactive Visualizer — its pictures and its rules — so
the home designer can show the same renders, live, on this site.

    python3 scripts/import-visualizer.py

Pine Grove's two visualizer pages (/interactive-exterior and
/interactive-kitchen) are run by Cummins Configurator. Each is a stack of
transparent picture layers over a base photograph, with a rule on every
layer saying which choices show it. This script reads both projects, saves
every picture as WebP under public/photos/visualizer/<scene>/, and writes
the layers, their rules, the option lists and their labels to
lib/customiser/visualizer.generated.ts. Never hand-edit that file.

Needs network access to pinegrovehomes.com and cumminsconfigurator.com, and
Python 3 with Pillow.
"""
import io, json, os, re, sys, urllib.request
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_IMG = os.path.join(REPO, "public", "photos", "visualizer")
OUT_TS = os.path.join(REPO, "lib", "customiser", "visualizer.generated.ts")
PG = "https://www.pinegrovehomes.com"
API = "https://cumminsconfigurator.com/wp-admin/admin-ajax.php?action=load_home_project&home_project_id="
SCENES = {"exterior": f"{PG}/interactive-exterior", "kitchen": f"{PG}/interactive-kitchen"}
UA = {"User-Agent": "Mozilla/5.0 (compatible; site-import)"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def state_key(attr):
    """`data-option-864` → `option-864`; `data-siding` → `siding`."""
    return attr[len("data-"):]


class Viewer(HTMLParser):
    SKIP = {"data-hc_thumb_unique_id", "data-option_id", "data-order", "data-hc_unique_id"}

    def __init__(self):
        super().__init__()
        self.stack = []  # (tag, info)
        self.defaults, self.native = {}, (0, 0)
        self.layers, self.groups = [], []
        self.text_target = None
        self.seq = 0

    def cond(self):
        when, order = {}, 0
        for _, info in self.stack:
            when.update(info.get("when", {}))
            if "order" in info:
                order = info["order"]
        return when, order

    def handle_starttag(self, tag, a):
        a = dict(a)
        cls = (a.get("class") or "").split()
        info = {}
        if "home-configurator-viewer" in cls:
            self.native = (int(a["data-native_width"]), int(a["data-native_height"]))
            self.defaults = {state_key(k): v for k, v in a.items()
                             if k.startswith("data-") and k not in ("data-native_width", "data-native_height",
                                                                    "data-prefer_portrait_layout")}
        if "hc-layer" in cls or "hc-background-image" in cls:
            info["layer"] = True
            info["when"] = {state_key(k): v for k, v in a.items() if k.startswith("data-") and k not in self.SKIP}
            if "data-order" in a:
                info["order"] = int(a["data-order"])
        if "hc-accordion-header" in cls:
            self.groups.append({"title": "", "sets": []})
        if "hc-accordion-title-button" in cls:
            self.text_target = ("group", None)
        if "hc-option-set" in cls:
            sid = next(c[len("hc-option-set-"):] for c in cls if c.startswith("hc-option-set-") and c != "hc-option-set")
            self.groups[-1]["sets"].append({"id": sid, "label": "", "options": []})
            info["set"] = True
        if tag == "label" and any("set" in i for _, i in self.stack):
            self.text_target = ("set", None)
        if tag == "span" and "hc-option-current-label" in cls:
            self.text_target = None
        if tag == "li" and "hc-thumb-option" in cls:
            thumb = re.search(r"url\(([^)]+)\)", a.get("style", ""))
            self.groups[-1]["sets"][-1]["options"].append(
                {"value": a["data-option_value"], "label": a["data-option_label"], "thumb": thumb.group(1) if thumb else None})
        if tag == "img" and any(i.get("layer") for _, i in self.stack):
            when, order = self.cond()
            self.layers.append({"order": order, "seq": self.seq, "when": when, "src": a["src"]})
            self.seq += 1
        if tag not in ("img", "br", "input"):
            self.stack.append((tag, info))

    def handle_endtag(self, tag):
        if tag in ("img", "br", "input"):
            return
        while self.stack:
            t, _ = self.stack.pop()
            if t == tag:
                break
        if tag in ("a", "label"):
            self.text_target = None

    def handle_data(self, d):
        d = d.strip()
        if not d or not self.text_target:
            return
        kind, _ = self.text_target
        if kind == "group":
            self.groups[-1]["title"] += d
        elif kind == "set":
            self.groups[-1]["sets"][-1]["label"] += d.rstrip(":")


def webp_name(url):
    return re.sub(r"[^A-Za-z0-9_.-]", "-", url.split("/uploads/")[-1].replace("/", "-")).rsplit(".", 1)[0] + ".webp"


def save(url, folder, thumb=False):
    name = webp_name(url)
    path = os.path.join(folder, name)
    if not os.path.exists(path):
        im = Image.open(io.BytesIO(get(url)))
        im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
        if thumb:
            im.thumbnail((120, 120))
        im.save(path, "WEBP", quality=82, method=6)
    return name


def scene(name, page):
    html = get(page).decode("utf-8", "replace")
    pid = re.search(r'data-home_project_id="(\d+)"', html).group(1)
    data = json.loads(get(API + pid))
    v = Viewer()
    v.feed(data["viewer_html"])
    folder = os.path.join(OUT_IMG, name)
    os.makedirs(folder, exist_ok=True)
    urls = {l["src"] for l in v.layers}
    thumbs = {o["thumb"] for g in v.groups for s in g["sets"] for o in s["options"] if o["thumb"]}
    with ThreadPoolExecutor(8) as ex:
        names = dict(zip(urls, ex.map(lambda u: save(u, folder), urls)))
        tnames = dict(zip(thumbs, ex.map(lambda u: save(u, folder + "/thumbs", True) if os.makedirs(folder + "/thumbs", exist_ok=True) is None else None, thumbs)))
    base = f"/photos/visualizer/{name}/"
    layers = sorted(v.layers, key=lambda l: (l["order"], l["seq"]))
    return {
        "title": data["title"],
        "source": page,
        "width": v.native[0],
        "height": v.native[1],
        "defaults": v.defaults,
        "groups": [{"title": g["title"], "sets": [{"id": s["id"], "label": s["label"], "options": [
            {"value": o["value"], "label": o["label"], "thumb": base + "thumbs/" + tnames[o["thumb"]] if o["thumb"] else None}
            for o in s["options"]]} for s in g["sets"]]} for g in v.groups if g["sets"]],
        "layers": [{"when": l["when"], "src": base + names[l["src"]]} for l in layers],
    }


if __name__ == "__main__":
    out = {}
    for name, page in SCENES.items():
        out[name] = scene(name, page)
        print(name, len(out[name]["layers"]), "layers,",
              sum(len(s["options"]) for g in out[name]["groups"] for s in g["sets"]), "options")
    body = json.dumps(out, indent=1, ensure_ascii=False)
    open(OUT_TS, "w").write(
        "/* GENERATED by scripts/import-visualizer.py from Pine Grove's Interactive Visualizer — do not edit by hand. */\n\n"
        "export type VisualizerOption = { value: string; label: string; thumb: string | null };\n"
        "export type VisualizerSet = { id: string; label: string; options: VisualizerOption[] };\n"
        "export type VisualizerLayer = { when: Record<string, string>; src: string };\n"
        "export type VisualizerScene = {\n  title: string;\n  source: string;\n  width: number;\n  height: number;\n"
        "  defaults: Record<string, string>;\n  groups: { title: string; sets: VisualizerSet[] }[];\n"
        "  /** Bottom first. A layer shows when every choice in `when` is the current one. */\n"
        "  layers: VisualizerLayer[];\n};\n\n"
        f"export const visualizer: Record<\"exterior\" | \"kitchen\", VisualizerScene> = {body};\n")
    print("wrote", OUT_TS)
