"use server";

import { redirect } from "next/navigation";
import { getListing, listings } from "@/lib/homes";
import { site } from "@/lib/site";
import { parseAttribution } from "@/lib/attribution";
import { submitLead } from "@/lib/ghl/submit";
import { screenLead } from "@/lib/spam";
import { sendTourNotice } from "@/lib/tour-notice";
import {
  TIME_SLOTS,
  type WalkthroughField,
  type WalkthroughState,
} from "@/lib/walkthrough";
import { planSpec } from "@/lib/customiser/plan";
import {
  describeExterior,
  readExterior,
  writeExterior,
} from "@/lib/customiser/choices";
import {
  describeKitchen,
  readKitchen,
  writeKitchen,
} from "@/lib/customiser/kitchen-choices";
import {
  describeVisualizer,
  readModes,
  readVisualizer,
  writeModes,
  writeVisualizer,
} from "@/lib/customiser/visualizer";
import type { DesignField, DesignState } from "@/lib/customiser/lead";

const digits = (s: string) => s.replace(/\D/g, "");
const clean = (v: FormDataEntryValue | null, max = 200) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/**
 * Takes a walkthrough request — `components/inquiry-form.tsx`, on the contact
 * page and at the foot of every listing.
 *
 * It used to resolve locally and go nowhere, which was fine for a template
 * and a quiet way to lose a lead on a live site. It now goes where every
 * other form goes: `lib/ghl/submit.ts`. Once GHL has the contact, it then
 * tells the AI app (`lib/tour-notice.ts`) so the lead's pipeline card goes to
 * Lot Appointment.
 *
 * Validation mirrors what the form checked in the browser, because a Server
 * Function is reachable by direct POST and the browser's checks are a
 * courtesy rather than a guard.
 */
export async function requestWalkthrough(
  _prev: WalkthroughState,
  formData: FormData,
): Promise<WalkthroughState> {
  // Honeypot: real people leave this hidden field empty.
  if (clean(formData.get("company"))) {
    return { status: "ok", message: "Thanks — we'll be in touch shortly." };
  }

  const values = {
    name: clean(formData.get("name"), 80),
    email: clean(formData.get("email"), 120),
    phone: clean(formData.get("phone"), 32),
    home: clean(formData.get("home"), 80),
    date: clean(formData.get("date"), 20),
    slot: clean(formData.get("slot"), 40),
    message: clean(formData.get("message"), 1000),
  };
  const callFirst = !!clean(formData.get("callFirst"));

  const fieldErrors: Partial<Record<WalkthroughField, string>> = {};
  if (values.name.length < 2) fieldErrors.name = "Tell us what to call you.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(values.email))
    fieldErrors.email = "That email doesn't look right.";
  if (values.phone && digits(values.phone).length < 10)
    fieldErrors.phone = "Ten digits, or leave it blank.";
  if (
    values.date &&
    new Date(values.date) < new Date(new Date().toDateString())
  )
    fieldErrors.date = "Pick a date that hasn't happened yet.";

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Almost — fix the highlighted fields.",
      fieldErrors,
      values,
      callFirst,
    };
  }

  /* The select posts a slug. What the CRM wants is the home's name, its model
     code and a link straight back to the page they were reading. */
  /* Vendor pitches, placeholder phones and scripted fills are kept but held
     out of the AI and the pipeline — `lib/spam.ts`. */
  const verdict = screenLead({
    ...values,
    elapsedMs: clean(formData.get("elapsedMs"), 20),
  });

  const listing = listings.find((l) => l.slug === values.home);
  const homeName = listing
    ? [listing.name, listing.model].filter(Boolean).join(" · ")
    : undefined;

  const result = await submitLead({
    form: "walkthrough-request",
    name: values.name,
    email: values.email,
    phone: values.phone || undefined,
    homeName,
    homeUrl: listing
      ? `${site.url.replace(/\/$/, "")}/listings/${listing.slug}`
      : undefined,
    savedHomes: clean(formData.get("savedHomes"), 600)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    walkthroughDate: values.date || undefined,
    /* Allowlisted rather than echoed — it arrives from the client. */
    walkthroughSlot: (TIME_SLOTS as readonly string[]).includes(values.slot)
      ? values.slot
      : undefined,
    callFirst,
    notes: values.message || undefined,
    attribution: parseAttribution(formData.get("attribution")),
    spamReasons: verdict.spam ? verdict.reasons : undefined,
  });

  if (!result.ok) {
    return {
      status: "error",
      message: `Something broke on our end. Call us on ${site.phone} and we'll book it by hand.`,
      values,
      callFirst,
    };
  }

  /* Possible spam: the sender sees the same thanks, but there is no lot
     appointment and no thank-you page, so no ad platform counts it. */
  if (verdict.spam) {
    return { status: "ok", message: "Thanks — we'll be in touch shortly." };
  }

  /* A walkthrough asked for is a lot appointment: the AI app moves the
     contact's card there. Only when GHL took the contact; never throws. */
  if (result.contactId) {
    await sendTourNotice(
      result.contactId,
      "request",
      process.env.GHL_LOCATION_ID,
    );
  }

  /* The thank-you page is the conversion URL Google Ads and GA count. */
  redirect("/thank-you?form=walkthrough-request");
}

/**
 * Takes a design from the home designer (`app/listings/[slug]/design`).
 *
 * The design arrives as the page's own query string and is read again here
 * through the same validators the page draws with, so what reaches the CRM is
 * exactly what was drawn — and a forged post cannot describe an option Pine
 * Grove does not offer on that plan. The note lists every selection, marks
 * the optional ones, and the link reopens the design as it was sent.
 */
export async function sendDesign(
  _prev: DesignState,
  formData: FormData,
): Promise<DesignState> {
  if (clean(formData.get("company"))) {
    return { status: "ok", message: "Thanks — we'll be in touch shortly." };
  }

  const values = {
    name: clean(formData.get("name"), 80),
    email: clean(formData.get("email"), 120),
    phone: clean(formData.get("phone"), 32),
    message: clean(formData.get("message"), 1000),
  };
  const fieldErrors: Partial<Record<DesignField, string>> = {};
  if (values.name.length < 2) fieldErrors.name = "Tell us what to call you.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(values.email))
    fieldErrors.email = "That email doesn't look right.";
  if (values.phone && digits(values.phone).length < 10)
    fieldErrors.phone = "Ten digits, or leave it blank.";
  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Almost — fix the highlighted fields.",
      fieldErrors,
      values,
    };
  }

  const verdict = screenLead({
    ...values,
    elapsedMs: clean(formData.get("elapsedMs"), 20),
  });

  const listing = getListing(clean(formData.get("home"), 80));
  const spec = listing && planSpec(listing);
  if (!listing || !spec) {
    return {
      status: "error",
      message: `That plan can't be designed here. Call us on ${site.phone}.`,
      values,
    };
  }
  const params = new URLSearchParams(clean(formData.get("design"), 2000));
  const exterior = readExterior(spec, params);
  const kitchen = readKitchen(params);
  const vExterior = readVisualizer("exterior", params);
  const vKitchen = readVisualizer("kitchen", params);
  const modes = readModes(params);
  const q = writeKitchen(kitchen, writeExterior(spec, exterior));
  writeVisualizer("exterior", vExterior, q);
  writeVisualizer("kitchen", vKitchen, q);
  const query = writeModes(modes, q).toString();
  const base = site.url.replace(/\/$/, "");
  const designUrl = `${base}/listings/${listing.slug}/design${query ? `?${query}` : ""}`;

  const line = (r: { label: string; value: string; optional: boolean }) =>
    `- ${r.label}: ${r.value}${r.optional ? "  [optional]" : ""}`;
  const notes = [
    values.message,
    `Design for ${listing.model ?? listing.name} (Pine Grove):`,
    modes.exterior === "visualizer"
      ? "Exterior (Pine Grove visualizer)"
      : "Exterior",
    ...(modes.exterior === "visualizer"
      ? describeVisualizer("exterior", vExterior)
      : describeExterior(spec, exterior)
    ).map(line),
    modes.kitchen === "visualizer"
      ? "Kitchen (Pine Grove visualizer)"
      : "Kitchen",
    ...(modes.kitchen === "visualizer"
      ? describeVisualizer("kitchen", vKitchen)
      : describeKitchen(kitchen)
    ).map(line),
    `Open the design: ${designUrl}`,
    "Colours on screen are approximate; availability and cost to be confirmed with Pine Grove.",
  ]
    .filter(Boolean)
    .join("\n");

  const result = await submitLead({
    form: "home-design",
    name: values.name,
    email: values.email,
    phone: values.phone || undefined,
    homeName:
      listing.model && listing.model !== listing.name
        ? `${listing.name} · ${listing.model}`
        : listing.name,
    homeUrl: designUrl,
    savedHomes: clean(formData.get("savedHomes"), 600)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    notes,
    attribution: parseAttribution(formData.get("attribution")),
    spamReasons: verdict.spam ? verdict.reasons : undefined,
  });

  if (!result.ok) {
    return {
      status: "error",
      message: `Something broke on our end. Call us on ${site.phone} and we'll take it down by hand.`,
      values,
    };
  }
  if (verdict.spam) {
    return { status: "ok", message: "Thanks — we'll be in touch shortly." };
  }
  redirect("/thank-you?form=home-design");
}
