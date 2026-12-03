/**
 * The Google tag this site loads on every page (`app/layout.tsx`).
 *
 * `GOOGLE_ADS_ID` is NERTO's Google Ads account tag. `conversionSendTo` is
 * the "AW-…/label" of the account's lead conversion action, "Submit lead
 * form" (primary, an event-based website action), which the thank-you page
 * fires once per lead. That action does not count page views of /thank-you,
 * so without this event no website lead reaches Google Ads.
 * `NEXT_PUBLIC_GOOGLE_ADS_CONVERSION` can override it with another of this
 * account's labels.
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
const valid = (v: string | undefined): v is string =>
  !!v && v.startsWith(`${GOOGLE_ADS_ID}/`) && /^AW-\d+\/[\w-]+$/.test(v);
/** "Submit lead form" (conversion action 7845339034) in NERTO's Google Ads account 203-066-4317. */
const LEAD_CONVERSION = `${GOOGLE_ADS_ID}/e3sgCJq_-ZwdEN2t9ftE`;
export const conversionSendTo: string | undefined = valid(raw) ? raw : LEAD_CONVERSION;

const rawPhone = process.env.NEXT_PUBLIC_GOOGLE_ADS_PHONE_CONVERSION?.trim();
/**
 * The "AW-…/label" of NERTO's website phone-tap conversion action, fired by
 * `components/phone-tap-tracking.tsx` when a visitor taps the lot's number.
 * It is a separate action from "Calls from ads" (calls placed from the ad
 * itself, which Google counts on its own) so a tap on the site is never
 * counted twice. Empty until that action exists in account 203-066-4317;
 * until then a tap still reaches GA4 as `phone_tap`, just not Google Ads.
 * `NEXT_PUBLIC_GOOGLE_ADS_PHONE_CONVERSION` can set or override it.
 */
const PHONE_CONVERSION: string | undefined = undefined;
export const phoneConversionSendTo: string | undefined = valid(rawPhone)
  ? rawPhone
  : PHONE_CONVERSION;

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
