import { readFile } from "node:fs/promises";
import path from "node:path";
import { customizerFor, materialsFor, sceneOf, SCENES_FOR, type Material } from "@/lib/customizer";
import { factoryLineFor } from "@/lib/customizer/factory";
import { aiPreviewOn, AI_PREVIEW } from "@/lib/customizer/ai";
import { getListing } from "@/lib/homes";

/*
 * POST /api/customizer/render — one AI preview of a buyer's picks on one of
 * the home's own photographs.
 *
 * The page sends a home, a photograph and the picks; everything the model
 * is told comes from the server's own copy of the décor guide, never from
 * the request: an unknown home, photo or finish is refused, and only the
 * picks for the surfaces that photograph shows are drawn. The model gets
 * the photograph and the guide's picture of each pick, and is told to
 * repaint those surfaces and nothing else.
 *
 * It spends money (about $0.13 a render on the default model), so it only
 * runs when `GEMINI_API_KEY` is set, a visitor gets `AI_PREVIEW.perVisitor`
 * renders an hour, and each server instance stops at `AI_PREVIEW.perDay`.
 * Google's own quota on the key is the hard ceiling.
 */

export const maxDuration = 90;

const API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent";

const hits = new Map<string, { count: number; resetAt: number }>();
let day = { key: "", count: 0 };

function overLimit(ip: string): string | null {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.key !== today) day = { key: today, count: 0 };
  if (day.count >= AI_PREVIEW.perDay) return "busy";
  const seen = hits.get(ip);
  if (!seen || now > seen.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
    if (hits.size > 5000) for (const [k, v] of hits) if (now > v.resetAt) hits.delete(k);
  } else if (++seen.count > AI_PREVIEW.perVisitor) return "limit";
  day.count += 1;
  return null;
}

async function publicFile(src: string) {
  const clean = path.posix.normalize(src).replace(/^(\.\.\/)+/, "");
  if (!/^\/(photos\/homes|customizer\/swatches)\//.test(clean)) throw new Error("not a site image");
  const buf = await readFile(path.join(process.cwd(), "public", clean));
  const ext = clean.split(".").pop();
  return { data: buf.toString("base64"), mimeType: ext === "webp" ? "image/webp" : ext === "png" ? "image/png" : "image/jpeg" };
}

const ASPECTS: [string, number][] = [["1:1", 1], ["4:3", 4 / 3], ["3:2", 1.5], ["16:9", 16 / 9], ["21:9", 21 / 9], ["3:4", 0.75], ["2:3", 2 / 3], ["9:16", 9 / 16]];

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!aiPreviewOn() || !key) return Response.json({ ok: false, error: "off" }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "bad-json" }, { status: 400 });
  }
  const slug = typeof body.home === "string" ? body.home : "";
  const photoKey = typeof body.photo === "string" ? body.photo : "";
  const raw = body.picks && typeof body.picks === "object" ? (body.picks as Record<string, unknown>) : {};

  const listing = getListing(slug);
  const photos = customizerFor(slug);
  const photo = photos?.[photoKey];
  if (!listing || !photos || !photo) return Response.json({ ok: false, error: "unknown-home" }, { status: 404 });

  const groups = materialsFor(photos, factoryLineFor(listing), { multiSection: listing.sections !== undefined && listing.sections !== "single" });
  const scene = sceneOf(photoKey);
  const picks = groups.flatMap((g) => {
    const id = raw[g.material];
    if (typeof id !== "string" || id === "as-built") return [];
    if (!SCENES_FOR[g.material as Material]?.includes(scene)) return [];
    const f = g.finishes.find((x) => x.id === id);
    return f ? [{ group: g, finish: f }] : [];
  });
  if (!picks.length) return Response.json({ ok: false, error: "nothing-to-draw" }, { status: 400 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
  const limited = overLimit(ip);
  if (limited) return Response.json({ ok: false, error: limited }, { status: 429 });

  const parts: Record<string, unknown>[] = [];
  try {
    parts.push({ inlineData: await publicFile(photo.src) });
    const lines: string[] = [];
    let n = 2;
    for (const { group, finish } of picks) {
      const what = [finish.product, finish.label].filter(Boolean).join(", ");
      if (finish.swatch) {
        parts.push({ inlineData: await publicFile(finish.swatch) });
        lines.push(`- ${group.label}: ${what}. Match image ${n++} exactly: its colour, pattern and texture.`);
      } else if (finish.color) lines.push(`- ${group.label}: ${what}, colour ${finish.color}.`);
    }
    parts.unshift({
      text:
        `Image 1 is a photograph of a ${scene === "exterior" || scene === "porch" ? "manufactured home from outside" : `manufactured home's ${scene}`}. ` +
        `Edit image 1 so these surfaces show the finishes below, as a manufacturer's sample would look installed:\n${lines.join("\n")}\n` +
        "Change only those surfaces. Keep everything else exactly as photographed: the layout, every object, window, fixture and piece of furniture, the framing, the perspective and the light. " +
        "Keep each surface's shape, edges, seams and profile; the new finish sits in the scene's real light with the same shadows and highlights. " +
        "Do not add, remove or move anything, and add no text. Photorealistic.",
    });
  } catch {
    return Response.json({ ok: false, error: "image-missing" }, { status: 500 });
  }

  const ratio = photo.width / photo.height;
  const aspect = ASPECTS.reduce((a, b) => (Math.abs(b[1] - ratio) < Math.abs(a[1] - ratio) ? b : a))[0];
  const res = await fetch(API.replace("{model}", AI_PREVIEW.model), {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: aspect } },
    }),
  }).catch(() => null);
  if (!res || !res.ok) {
    /* Google's own reason, so a refusal can be traced from the logs: 402
       and 403 are the key's billing or access, 429 its quota. */
    const why = res ? (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300) : "no response";
    console.error("[customizer-render] model refused", res?.status, why);
    const error = res?.status === 429 ? "busy" : res?.status === 402 || res?.status === 403 ? "unavailable" : "failed";
    return Response.json({ ok: false, error }, { status: 502 });
  }
  const data = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType?: string } }[] } }[] };
  const img = data.candidates?.flatMap((c) => c.content?.parts ?? []).find((p) => p.inlineData)?.inlineData;
  if (!img) return Response.json({ ok: false, error: "failed" }, { status: 502 });
  return new Response(new Uint8Array(Buffer.from(img.data, "base64")), {
    headers: { "content-type": img.mimeType ?? "image/png", "cache-control": "private, max-age=86400" },
  });
}
