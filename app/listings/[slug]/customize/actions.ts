"use server";

import { redirect } from "next/navigation";
import { parseAttribution } from "@/lib/attribution";
import { buildLines, cleanPicks, paletteFor } from "@/lib/customizer";
import type { CustomizerField, CustomizerState } from "@/lib/customizer/lead";
import { submitLead } from "@/lib/ghl/submit";
import { getListing } from "@/lib/homes";
import { site } from "@/lib/site";

const digits = (s: string) => s.replace(/\D/g, "");
const clean = (v: FormDataEntryValue | null, max = 200) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/**
 * Sends a customizer build. The build arrives as JSON in a hidden input and
 * is checked against the home's palette, so only finishes the décor guide
 * lists reach the CRM. It leaves by the same door as every other lead:
 * `lib/ghl/submit.ts`.
 */
export async function sendBuild(
  _prev: CustomizerState,
  formData: FormData,
): Promise<CustomizerState> {
  // Honeypot: real people leave this hidden field empty.
  if (clean(formData.get("company"))) redirect("/thank-you?form=home-customizer");

  const values = {
    name: clean(formData.get("name"), 80),
    phone: clean(formData.get("phone"), 32),
    email: clean(formData.get("email"), 120),
    message: clean(formData.get("message"), 1000),
  };

  const fieldErrors: Partial<Record<CustomizerField, string>> = {};
  if (values.name.length < 2) fieldErrors.name = "Tell us what to call you.";
  if (digits(values.phone).length < 10) fieldErrors.phone = "Ten digits, so we can call you with a price.";
  if (values.email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(values.email))
    fieldErrors.email = "That email doesn't look right.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Almost — fix the highlighted fields.", fieldErrors, values };
  }

  const listing = getListing(clean(formData.get("home"), 80));
  const palette = listing && paletteFor(listing);
  if (!listing || !palette) {
    return { status: "error", message: `Something broke on our end. Call us on ${site.phone}.`, values };
  }

  let raw: unknown = null;
  try {
    raw = JSON.parse(clean(formData.get("build"), 4000) || "null");
  } catch {
    raw = null;
  }
  const picks = cleanPicks(palette, raw);
  const homeName = [listing.name, listing.model].filter(Boolean).join(" · ");

  const result = await submitLead({
    form: "home-customizer",
    name: values.name,
    phone: values.phone,
    email: values.email || undefined,
    homeName,
    homeUrl: `${site.url.replace(/\/$/, "")}/listings/${listing.slug}`,
    customizerBuild: [`${homeName} — from the ${palette.name}`, ...buildLines(palette, picks)].join("\n"),
    savedHomes: clean(formData.get("savedHomes"), 600)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    notes: values.message || undefined,
    attribution: parseAttribution(formData.get("attribution")),
  });

  if (!result.ok) {
    return {
      status: "error",
      message: `Something broke on our end. Call us on ${site.phone} and we'll take your build by phone.`,
      values,
    };
  }

  /* The thank-you page is the conversion URL Google Ads and GA count. */
  redirect("/thank-you?form=home-customizer");
}
