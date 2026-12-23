/**
 * Every photograph on Pine Grove's model pages, for plans that have none here.
 *
 *   node scripts/grab-pine-grove-photos.mjs
 *
 * Reads the public model page of each Pine Grove plan with no photograph,
 * drops logos, line drawings and blank placeholders, and writes the rest to
 * `.review/pine-grove/<slug>/NN.webp` with a numbered contact sheet per plan
 * and `report.json` (source links, 3D tours, failures).
 *
 * Nothing it writes is on the site. A person looks at the sheets, then files
 * the good ones in `lib/model-galleries.ts`: Pine Grove's pages sometimes
 * picture another model. Run by `.github/workflows/grab-pine-grove-photos.yml`.
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = ".review/pine-grove";
const HOST = /^https:\/\/(images\.squarespace-cdn\.com\/content|static1\.squarespace\.com\/static)\//;
const SKIP = /logo|cobranded|favicon|\/universal\/|\.(js|css|svg|ico|pdf|woff2?)$/i;
const TOUR = /https:\/\/(?:my\.matterport\.com\/show|embed\.ricoh360\.com|embed\.ricohtours\.com)[^\s"'<>\\]+/g;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function get(url) {
  for (let n = 1; ; n++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (n === 3) throw err;
      await pause(2000 * n);
    }
  }
}

/** Page images in order, `url → alt`, from every attribute Squarespace uses. */
function imagesIn(html) {
  const found = new Map();
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const alt = unescape(tag.match(/\balt="([^"]*)"/i)?.[1] ?? "");
    for (const [, raw] of tag.matchAll(/\b(?:data-src|data-image|src)="([^"]+)"/gi)) {
      const url = unescape(raw).replace(/^http:/, "https:").replace(/^\/\//, "https://").split("?")[0];
      if (HOST.test(url) && !SKIP.test(url) && !found.get(url)) found.set(url, alt);
    }
  }
  return [...found].map(([url, alt]) => ({ url, alt }));
}

async function isDrawing(buf) {
  const { data, info } = await sharp(buf)
    .flatten({ background: "white" })
    .toColourspace("srgb")
    .resize(160, 120, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let white = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    if (Math.min(...data.subarray(i, i + Math.min(3, info.channels))) > 247) white++;
  }
  return white / (info.width * info.height) > 0.45;
}

async function sheet(files, out) {
  const W = 400, H = 300, COLS = 5;
  const tiles = await Promise.all(
    files.map(async (file, i) => ({
      input: await sharp(await sharp(file).resize(W, H, { fit: "contain", background: "#222" }).toBuffer())
        .composite([
          {
            input: Buffer.from(
              `<svg width="52" height="34"><rect width="52" height="34"/><text x="7" y="25" font-size="24" font-family="sans-serif" fill="#fff">${i + 1}</text></svg>`,
            ),
            gravity: "northwest",
          },
        ])
        .jpeg()
        .toBuffer(),
      left: (i % COLS) * W,
      top: Math.floor(i / COLS) * H,
    })),
  );
  await sharp({
    create: { width: W * Math.min(COLS, files.length), height: H * Math.ceil(files.length / COLS), channels: 3, background: "#222" },
  })
    .composite(tiles)
    .jpeg({ quality: 78 })
    .toFile(out);
}

const catalogue = await readFile("lib/catalogue.generated.ts", "utf8");
const filed = await readFile("lib/model-galleries.ts", "utf8");
const plans = catalogue
  .split(/\n  \{\n/)
  .map((block) => ({ slug: block.match(/slug: "([^"]+)"/)?.[1], url: block.match(/sourceUrl: "([^"]+)"/)?.[1] }))
  .filter(
    ({ slug, url }) =>
      slug &&
      url?.startsWith("https://www.pinegrovehomes.com/") &&
      !existsSync(path.join("public/photos/homes", slug)) &&
      !filed.includes(`"${slug}": [`),
  );
console.log(`${plans.length} Pine Grove plans have no photograph`);
if (process.argv[2] === "list") process.exit(0);

const report = {};
let photos = 0;
for (const { slug, url } of plans) {
  const entry = { url, tours: [], photos: [], drawings: 0, failed: [] };
  try {
    const html = (await get(url)).toString("utf8");
    entry.tours = [...new Set(unescape(html).match(TOUR) ?? [])];
    const seen = new Set(), files = [];
    for (const image of imagesIn(html)) {
      try {
        const buf = await get(`${image.url}?format=2500w`);
        const id = createHash("sha1").update(buf).digest("hex");
        if (seen.has(id)) continue;
        seen.add(id);
        if (await isDrawing(buf)) {
          entry.drawings++;
          continue;
        }
        const file = path.join(OUT, slug, `${String(files.length + 1).padStart(2, "0")}.webp`);
        await mkdir(path.dirname(file), { recursive: true });
        await sharp(buf).rotate().resize(1600, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(file);
        files.push(file);
        entry.photos.push({ file: path.basename(file), ...image });
      } catch (err) {
        entry.failed.push(`${image.url}: ${err.message}`);
      }
    }
    if (files.length) await sheet(files, path.join(OUT, `${slug}.jpg`));
    photos += files.length;
  } catch (err) {
    entry.failed.push(`page: ${err.message}`);
  }
  report[slug] = entry;
  if (entry.photos.length || entry.tours.length || entry.failed.length)
    console.log(`${slug}: ${entry.photos.length} photos, ${entry.tours.length} tours, ${entry.failed.length} failed`);
  await pause(500);
}
await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
console.log(`${photos} photographs from ${Object.values(report).filter((e) => e.photos.length).length} plans`);
