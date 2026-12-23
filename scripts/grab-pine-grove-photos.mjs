/**
 * Every photograph Pine Grove publishes of the plans NERTO sells.
 *
 *   node scripts/grab-pine-grove-photos.mjs        # plans with no photograph
 *   node scripts/grab-pine-grove-photos.mjs all    # every Pine Grove plan
 *   (add `list` to print the plans and stop)
 *
 * For each plan it reads the model page and every `…-gallery` page in Pine
 * Grove's sitemap that is of the same model, whatever the year. Logos, line
 * drawings, blanks and repeats are dropped; the rest go to
 * `.review/pine-grove/<slug>/NN.webp`, with numbered contact sheets and
 * `report.json`: source links, 3D tours, floor-plan PDFs, the page's own
 * text, galleries that matched no plan, and failures.
 *
 * Nothing it writes is on the site. A person looks at the sheets, then files
 * the photographs in `lib/model-galleries.ts`: Pine Grove's pages sometimes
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

/** 16×16 difference hash: the same picture uploaded twice hashes alike. */
async function fingerprint(buf) {
  const px = await sharp(buf).rotate().flatten({ background: "white" }).greyscale().resize(17, 16, { fit: "fill" }).raw().toBuffer();
  const bits = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) bits.push(px[y * 17 + x] > px[y * 17 + x + 1]);
  return bits;
}
const apart = (a, b) => a.reduce((n, bit, i) => n + (bit !== b[i]), 0);

/** Model identity, as in `import-manufacturers.mjs`: NETR is never ignored. */
function modelKey(slug) {
  const bare = slug.toLowerCase().replace(/-gallery.*$/, "");
  const rest = bare.replace(/netr/, "");
  const digits = (rest.match(/\d+/g) ?? []).join("");
  return digits && { netr: /netr/.test(bare), prefix: rest.match(/[a-z]+/)?.[0] ?? "", digits };
}
const sameModel = (plan, gallery) =>
  plan.netr === gallery.netr && plan.digits === gallery.digits && (!gallery.prefix || plan.prefix === gallery.prefix);

const text = (html) =>
  unescape((html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? "").replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Contact sheets for all plans together, 48 pictures to a sheet. */
async function sheets(tiles) {
  const W = 250, H = 188, COLS = 8, PER = 48;
  for (let s = 0; s * PER < tiles.length; s++) {
    const page = tiles.slice(s * PER, (s + 1) * PER);
    const input = [];
    for (const [i, { slug, n, file }] of page.entries()) {
      const label = `${slug} ${n}`;
      const base = await sharp(file).resize(W, H, { fit: "contain", background: "#222" }).toBuffer();
      const tag = Buffer.from(
        `<svg width="${label.length * 9 + 8}" height="20"><rect width="100%" height="20"/><text x="4" y="15" font-size="14" font-family="monospace" fill="#fff">${label}</text></svg>`,
      );
      input.push({
        input: await sharp(base).composite([{ input: tag, gravity: "northwest" }]).jpeg({ quality: 80 }).toBuffer(),
        left: (i % COLS) * W,
        top: Math.floor(i / COLS) * H,
      });
    }
    await sharp({ create: { width: W * COLS, height: H * Math.ceil(page.length / COLS), channels: 3, background: "#222" } })
      .composite(input)
      .jpeg({ quality: 78 })
      .toFile(path.join(OUT, `sheet-${String(s + 1).padStart(3, "0")}.jpg`));
  }
}

const catalogue = await readFile("lib/catalogue.generated.ts", "utf8");
const filed = await readFile("lib/model-galleries.ts", "utf8");
const all = process.argv.includes("all");
const plans = catalogue
  .split(/\n  \{\n/)
  .map((block) => ({ slug: block.match(/slug: "([^"]+)"/)?.[1], url: block.match(/sourceUrl: "([^"]+)"/)?.[1] }))
  .filter(
    ({ slug, url }) =>
      slug &&
      url?.startsWith("https://www.pinegrovehomes.com/") &&
      (all || (!existsSync(path.join("public/photos/homes", slug)) && !filed.includes(`"${slug}": [`))),
  );
console.log(`${plans.length} Pine Grove plans to read`);
if (process.argv.includes("list")) process.exit(0);

const sitemap = (await get("https://www.pinegrovehomes.com/sitemap.xml")).toString("utf8");
const galleries = [...new Set([...sitemap.matchAll(/<loc>([^<]*gallery[^<]*)<\/loc>/gi)].map((m) => m[1]))].map((url) => ({
  url,
  key: modelKey(url.split("/").pop()),
  used: false,
}));
console.log(`${galleries.length} gallery pages in the sitemap`);

await mkdir(OUT, { recursive: true });
const report = {};
async function read({ slug, url }) {
  const entry = { url, galleries: [], tours: [], pdfs: [], text: "", photos: [], drawings: [], repeats: 0, failed: [] };
  report[slug] = entry;
  const pages = [url];
  for (const g of galleries) {
    if (g.key && sameModel(modelKey(slug), g.key)) {
      g.used = true;
      entry.galleries.push(g.url);
      pages.push(g.url);
    }
  }
  const images = new Map();
  for (const page of pages) {
    try {
      const html = (await get(page)).toString("utf8");
      if (page === url) entry.text = text(html);
      for (const tour of unescape(html).match(TOUR) ?? []) if (!entry.tours.includes(tour)) entry.tours.push(tour);
      for (const [, href] of html.matchAll(/href="([^"]+\.pdf)"/gi)) {
        const pdf = new URL(unescape(href), page).href;
        if (!entry.pdfs.includes(pdf)) entry.pdfs.push(pdf);
      }
      for (const image of imagesIn(html)) if (!images.has(image.url)) images.set(image.url, { ...image, page });
    } catch (err) {
      entry.failed.push(`${page}: ${err.message}`);
    }
  }
  const seen = [];
  for (const image of images.values()) {
    try {
      const buf = await get(`${image.url}?format=2500w`);
      if (await isDrawing(buf)) {
        entry.drawings.push(image);
        continue;
      }
      const print = await fingerprint(buf);
      if (seen.some((p) => apart(p, print) <= 3)) {
        entry.repeats++;
        continue;
      }
      seen.push(print);
      const file = path.join(OUT, slug, `${String(entry.photos.length + 1).padStart(2, "0")}.webp`);
      await mkdir(path.dirname(file), { recursive: true });
      const { width, height } = await sharp(buf).rotate().resize(1600, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 74 }).toFile(file);
      entry.photos.push({ file: path.basename(file), width, height, ...image });
    } catch (err) {
      entry.failed.push(`${image.url}: ${err.message}`);
    }
  }
  console.log(`${slug}: ${entry.photos.length} photos, ${entry.galleries.length} galleries, ${entry.failed.length} failed`);
  await pause(300);
}
const queue = [...plans];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await read(queue.shift()); }));

await sheets(
  plans.flatMap(({ slug }) => report[slug].photos.map((p, i) => ({ slug, n: i + 1, file: path.join(OUT, slug, p.file) }))),
);
await writeFile(
  path.join(OUT, "report.json"),
  JSON.stringify({ plans: report, unmatchedGalleries: galleries.filter((g) => !g.used).map((g) => g.url) }, null, 1),
);
const entries = Object.values(report);
console.log(
  `${entries.reduce((n, e) => n + e.photos.length, 0)} photographs of ${entries.filter((e) => e.photos.length).length} plans; ` +
    `${entries.reduce((n, e) => n + e.failed.length, 0)} failures; ${galleries.filter((g) => !g.used).length} galleries matched no plan`,
);
