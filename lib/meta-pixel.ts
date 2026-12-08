/**
 * The Meta (Facebook) pixel, browser side.
 *
 * Off until `NEXT_PUBLIC_META_PIXEL_ID` holds the dealer's pixel (dataset)
 * id: with it unset nothing loads, nothing is sent, and every helper here is
 * a no-op. One pixel per dealer, made in that dealer's ad account.
 *
 * Three events, matching the Google tag's:
 *   - PageView on every page, including in-site navigations
 *     (`components/meta-pixel.tsx`).
 *   - Lead on the thank-you page (`components/thank-you-conversion.tsx`),
 *     carrying the same event id the server sends to the Conversions API
 *     (`lib/meta-capi.ts`), so Meta counts the lead once, not twice.
 *   - Contact on a tap of the lot's phone number
 *     (`components/phone-tap-tracking.tsx`).
 */

import { trackingState } from "./consent";

const raw = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
/** Digits only, so a stray value in the variable cannot reach a script tag. */
export const META_PIXEL_ID: string | undefined = raw && /^\d{6,20}$/.test(raw) ? raw : undefined;

type Fbq = (...args: unknown[]) => void;

/** The page's `fbq`, or undefined when the pixel is off or this is the server. */
export function fbq(): Fbq | undefined {
  if (!META_PIXEL_ID || typeof window === "undefined") return undefined;
  const f = (window as unknown as { fbq?: Fbq }).fbq;
  return typeof f === "function" ? f : undefined;
}

const LEAD_KEY = "nerto:meta-lead-id";

/** Event ids are posted by the browser; the server only accepts this shape. */
export const EVENT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/**
 * The id of the lead this visitor is about to send. Kept in sessionStorage so
 * the form's hidden field and the thank-you page read the same one; rotated
 * once the thank-you page has fired, so a second enquiry is a second lead.
 * Browser only.
 */
export function leadEventId(): string | undefined {
  if (!META_PIXEL_ID || typeof window === "undefined") return undefined;
  /* Declined, opted out, or not yet asked: no Meta event for this lead. */
  if (trackingState() !== "on") return undefined;
  try {
    const stored = window.sessionStorage.getItem(LEAD_KEY);
    if (stored && EVENT_ID_PATTERN.test(stored)) return stored;
    const id = newId();
    window.sessionStorage.setItem(LEAD_KEY, id);
    return id;
  } catch {
    return undefined;
  }
}

export function rotateLeadEventId(): void {
  try {
    window.sessionStorage.removeItem(LEAD_KEY);
  } catch {
    /* Nothing to rotate. */
  }
}

/** The pixel's base code: loads fbevents.js, starts the pixel and counts the first page. */
export function pixelBootScript(pixelId: string): string {
  return (
    "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?" +
    "n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;" +
    "n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;" +
    "t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window," +
    "document,'script','https://connect.facebook.net/en_US/fbevents.js');" +
    `fbq('init','${pixelId}');fbq('track','PageView');`
  );
}
