/**
 * The Google tag this site loads on every page (`app/layout.tsx`).
 *
 * `GOOGLE_ADS_ID` is NERTO's Google Ads account tag. `conversionSendTo` is
 * the optional "AW-…/label" of the lead conversion action, from the
 * `NEXT_PUBLIC_GOOGLE_ADS_CONVERSION` environment variable: with it set, the
 * thank-you page fires that conversion as an event; without it, Google Ads
 * can still count the conversion as a page view of /thank-you, which
 * `components/google-tag-pageviews.tsx` makes sure is sent.
 */
export const GOOGLE_ADS_ID = "AW-18513483485";

/**
 * NERTO's Google Analytics 4 property ("New England Rent to Own", property
 * 566680169). Configured on the same Google tag as the Ads account, so the
 * one gtag.js loader serves both. GA4 sends its first page view from the
 * snippet and later in-site page views from its own enhanced measurement
 * (page changes on browser history), so `components/google-tag-pageviews.tsx`
 * only re-sends to the Ads tag — sending GA4 there too would count each
 * navigation twice. The thank-you page's `generate_lead` has no `send_to`, so
 * it reaches GA4 as well as Ads.
 */
export const GA4_ID = "G-S868277GS3";

const raw = process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION?.trim();
/* Only accept this account's own "AW-<id>/<label>" — anything else is ignored. */
export const conversionSendTo =
  raw && raw.startsWith(`${GOOGLE_ADS_ID}/`) && /^AW-\d+\/[\w-]+$/.test(raw) ? raw : undefined;

type Gtag = (...args: unknown[]) => void;

/**
 * The page's `gtag`. Before the tag's script has run it queues straight onto
 * `dataLayer`, exactly as the snippet's own `gtag` does, so an event fired on
 * a cold load of the thank-you page is held until the tag arrives rather
 * than lost.
 */
export function gtag(): Gtag | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { gtag?: Gtag; dataLayer?: unknown[] };
  if (typeof w.gtag === "function") return w.gtag;
  return function queue() {
    // eslint-disable-next-line prefer-rest-params -- gtag reads `arguments`, not an array
    (w.dataLayer ??= []).push(arguments);
  };
}
